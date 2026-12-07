/**
 * Clipboard watcher and in-memory dedupe.
 *
 * Privacy invariants:
 *   1. `ClipboardDedupeCache` never stores clipboard text. It stores an
 *      HMAC-SHA-256 digest keyed by a fresh 32-byte per-process key, so even an
 *      accidental dump of the instance reveals no payload and cannot be matched
 *      against a precomputed digest table.
 *   2. `runClipboardWatch` persists sanitized `Finding` metadata only: rule id,
 *      severity, title, subject and the stable finding id. The raw text never
 *      reaches `events/clip.jsonl`.
 */

import { createHmac, randomBytes } from "node:crypto";

import type { Finding } from "@/lib/core/contracts";
import { appendModuleEvent } from "@/lib/core/store";
import { runNativeHelper } from "@/lib/native/native-bridge";

import { scanClipboardText } from "./text-scanner";
import { inspectClipboardUrl } from "./url-inspector";

export const CLIP_DEDUPE_WINDOW_MS = 30_000;
export const CLIP_DEDUPE_MAX_ENTRIES = 256;
export const CLIP_DEDUPE_KEY_BYTES = 32;

export const CLIP_WATCH_DEFAULT_DURATION_MS = 60_000;
export const CLIP_WATCH_POLL_INTERVAL_MS = 1_000;

const SOURCE_LABEL = "Copied text";
const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const WHITESPACE_PATTERN = /\s/;

export interface ClipboardReadResult {
  readonly skipped: boolean;
  readonly reason?: string;
  readonly text?: string;
}

export type ClipboardPoller = () => ClipboardReadResult;

export interface ClipboardDedupeOptions {
  readonly windowMs?: number;
  readonly maxEntries?: number;
  /** Injected only by tests; production always generates a fresh key. */
  readonly key?: Uint8Array;
}

/**
 * Suppress an identical clipboard payload inside a short window.
 *
 * Raw strings never leave `shouldProcess`: only the keyed digest and the
 * acceptance time are retained.
 */
export class ClipboardDedupeCache {
  readonly windowMs: number;
  readonly maxEntries: number;
  readonly #key: Buffer;
  readonly #seen = new Map<string, number>();

  constructor(options: ClipboardDedupeOptions = {}) {
    this.windowMs = options.windowMs ?? CLIP_DEDUPE_WINDOW_MS;
    this.maxEntries = options.maxEntries ?? CLIP_DEDUPE_MAX_ENTRIES;
    this.#key =
      options.key === undefined
        ? randomBytes(CLIP_DEDUPE_KEY_BYTES)
        : Buffer.from(options.key);
  }

  /** True when this payload has not been seen inside the window. */
  shouldProcess(rawText: string, nowMs: number = Date.now()): boolean {
    const digest = createHmac("sha256", this.#key).update(rawText, "utf8").digest("hex");
    const seenAt = this.#seen.get(digest);

    if (seenAt !== undefined) {
      if (nowMs - seenAt < this.windowMs) {
        return false;
      }

      this.#seen.delete(digest);
    }

    this.#seen.set(digest, nowMs);
    this.#evictOldest();

    return true;
  }

  #evictOldest(): void {
    while (this.#seen.size > this.maxEntries) {
      const oldest = this.#seen.keys().next();

      if (oldest.done === true) {
        return;
      }

      this.#seen.delete(oldest.value);
    }
  }
}

export interface ClipboardWatchOptions {
  readonly once?: boolean;
  readonly durationMs?: number;
  readonly homeDir?: string;
  readonly poller?: ClipboardPoller;
  readonly cache?: ClipboardDedupeCache;
  /** Clock in milliseconds; injected so tests never wait. */
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
  /** Test-only bound so a finite poller sequence can finish quickly. */
  readonly maxPolls?: number;
  readonly sourceLabel?: string;
}

export interface ClipboardWatchResult {
  readonly ok: boolean;
  readonly module: "clip";
  readonly polls: number;
  readonly skipped: number;
  readonly deduplicated: number;
  readonly findings: readonly Finding[];
}

function parseHelperClipboard(): ClipboardReadResult {
  try {
    const result = runNativeHelper(["clipboard-once"]);
    const parsed = JSON.parse(result.stdout) as {
      ok?: unknown;
      skipped?: unknown;
      reason?: unknown;
      text?: unknown;
    };

    if (parsed.skipped === true) {
      return {
        skipped: true,
        reason: typeof parsed.reason === "string" ? parsed.reason : "excluded",
      };
    }

    if (typeof parsed.text !== "string") {
      return { skipped: true, reason: "no-text" };
    }

    return { skipped: false, text: parsed.text };
  } catch {
    return { skipped: true, reason: "helper-unavailable" };
  }
}

function looksLikeSingleUrl(text: string): boolean {
  const trimmed = text.trim();

  return trimmed.length > 0 && !WHITESPACE_PATTERN.test(trimmed) && URL_SCHEME_PATTERN.test(trimmed);
}

/** Scan one payload as text and, when it is exactly one URL, as a link. */
function inspectPayload(text: string, now: Date, sourceLabel: string): Finding[] {
  const findings: Finding[] = [...scanClipboardText(text, { now, sourceLabel }).findings];

  if (looksLikeSingleUrl(text)) {
    try {
      findings.push(...inspectClipboardUrl(text.trim(), { now }).findings);
    } catch {
      // Not a parseable URL; the text scan already covered the payload.
    }
  }

  return findings;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Poll the clipboard and report new findings.
 *
 * A password-manager exclusion (`skipped: true`) is respected: nothing is read,
 * no finding is invented and no event is written. `homeDir` is the only switch
 * that turns persistence on.
 */
export async function runClipboardWatch(
  options: ClipboardWatchOptions = {},
): Promise<ClipboardWatchResult> {
  const poller = options.poller ?? parseHelperClipboard;
  const cache = options.cache ?? new ClipboardDedupeCache();
  const clock = options.now ?? Date.now;
  const sleep = options.sleep ?? defaultSleep;
  const once = options.once ?? false;
  const durationMs = options.durationMs ?? CLIP_WATCH_DEFAULT_DURATION_MS;
  const maxPolls = options.maxPolls ?? Number.POSITIVE_INFINITY;
  const sourceLabel = options.sourceLabel ?? SOURCE_LABEL;
  const deadline = clock() + durationMs;
  const findings: Finding[] = [];

  let polls = 0;
  let skipped = 0;
  let deduplicated = 0;

  while (polls < maxPolls && (once || clock() < deadline)) {
    const read = poller();
    polls += 1;

    if (read.skipped || typeof read.text !== "string") {
      skipped += 1;
    } else if (!cache.shouldProcess(read.text, clock())) {
      deduplicated += 1;
    } else {
      const now = new Date(clock());
      const newFindings = inspectPayload(read.text, now, sourceLabel);
      findings.push(...newFindings);

      if (options.homeDir !== undefined) {
        for (const finding of newFindings) {
          appendModuleEvent(
            "clip",
            {
              type: "finding",
              summary: finding.summary,
              data: {
                findingId: finding.id,
                ruleId: finding.ruleId,
                severity: finding.severity,
                title: finding.title,
                subject: finding.subject,
              },
            },
            now,
            { WONDERGUARD_HOME: options.homeDir },
          );
        }
      }
    }

    if (once || polls >= maxPolls || clock() >= deadline) {
      break;
    }

    await sleep(CLIP_WATCH_POLL_INTERVAL_MS);
  }

  return {
    ok: findings.length === 0,
    module: "clip",
    polls,
    skipped,
    deduplicated,
    findings,
  };
}
