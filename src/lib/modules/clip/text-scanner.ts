/**
 * `clip` text inspector.
 *
 * Pipeline:
 *   1. refuse input over `MAX_CLIP_SCAN_BYTES`;
 *   2. strip invisible, bidi, Tag and ANSI characters, counting each class and
 *      recording the exact code points;
 *   3. run every linear rule over the visible text, one truncated line at a
 *      time (`MAX_SCAN_LINE_LENGTH`);
 *   4. return `normalizedText` with every secret-shaped value already replaced
 *      by its `redactSecret` preview.
 *
 * Privacy invariant: raw clipboard text is held in memory for the duration of
 * the call only. No finding, no evidence field and no returned string carries a
 * raw secret. Every pattern is bounded and linear: fixed-width character
 * classes, no nested quantifiers, and a hard per-line cap before matching.
 */

import type { Finding, FindingSeverity } from "@/lib/core/contracts";
import { RESOURCE_LIMITS, truncateForRegex, utf8ByteLength } from "@/lib/core/resource-limits";
import { evaluateSecretRules, redactSecretsInText } from "@/lib/secrets/rules";
import { redactSecret } from "@/lib/security/redact";
import { sanitizeTerminalText } from "@/lib/core/terminal-sanitizer";

import { CLIP_RULE_IDS } from "./clip-rules";
import { createClipFinding } from "./finding-factory";

/** 1 MiB is far more text than a person pastes, and bounds every later scan. */
export const MAX_CLIP_SCAN_BYTES = 1_048_576;
/** Mirrors Module 1's regex ceiling; no rule sees a longer line. */
export const MAX_SCAN_LINE_LENGTH = RESOURCE_LIMITS.MAX_REGEX_INPUT_CHARS;
/** A hostile paste cannot produce an unbounded finding list. */
export const MAX_CLIP_FINDINGS = 200;
/** Distinct code points named in one evidence string. */
export const MAX_EVIDENCE_CODEPOINTS = 10;
/** A decoded `-EncodedCommand` payload is only inspected up to this size. */
export const MAX_DECODED_COMMAND_BYTES = 8_192;
/** Longest base64 payload the encoded-command rule will attempt to decode. */
export const MAX_ENCODED_PAYLOAD_CHARS = 16_384;
/** Base64 needs at least this many characters to be worth decoding. */
export const MIN_ENCODED_PAYLOAD_CHARS = 16;
/** Preview length for a decoded command, before `redactSecret` masks it. */
export const DECODED_PREVIEW_CHARS = 200;

const ZERO_WIDTH_CODEPOINTS: readonly number[] = Object.freeze([
  0x200b, 0x200c, 0x200d, 0x2060, 0xfeff, 0x180e,
]);
const BIDI_MIN_FIRST = 0x202a;
const BIDI_MAX_FIRST = 0x202e;
const BIDI_MIN_SECOND = 0x2066;
const BIDI_MAX_SECOND = 0x2069;
const TAG_MIN = 0xe0000;
const TAG_MAX = 0xe007f;

/**
 * ANSI/OSC/DCS sequences, all bounded. The OSC and DCS bodies are capped at
 * 2048 characters so a paste full of unterminated introducers stays linear.
 */
const ANSI_SEQUENCE =
  /\u001B\[[0-?]*[ -/]*[@-~]|\u009B[0-?]*[ -/]*[@-~]|\u001B\][^\u0007\u001B]{0,2048}(?:\u0007|\u001B\\)|\u001B[PX^_][^\u001B]{0,2048}\u001B\\/g;

const EXECUTABLE_HINT =
  /\b(?:powershell|pwsh|cmd|mshta|curl|wget|iex|invoke-|certutil|bitsadmin|rundll32|regsvr32)\b/i;

const CLICKFIX_PATTERNS: readonly {
  readonly pattern: RegExp;
  readonly reason: string;
  readonly severity: FindingSeverity;
}[] = Object.freeze([
  {
    pattern: /\bmshta(?:\.exe)?\b[^\r\n]{0,160}https?:\/\//i,
    reason: "a remote script launched with mshta",
    severity: "critical",
  },
  {
    pattern:
      /\b(?:irm|invoke-restmethod|invoke-webrequest)\b[^\r\n|]{0,300}\|\s*(?:iex|invoke-expression)\b/i,
    reason: "a download piped straight into PowerShell",
    severity: "critical",
  },
  {
    pattern: /\b(?:curl|wget)(?:\.exe)?\b[^\r\n|]{0,300}\|\s*(?:sh|bash|pwsh|powershell)(?:\.exe)?\b/i,
    reason: "a download piped straight into a shell",
    severity: "critical",
  },
  {
    pattern: /\bcertutil(?:\.exe)?\b[^\r\n]{0,160}-urlcache\b/i,
    reason: "a file fetched with a Windows certificate tool",
    severity: "high",
  },
  {
    pattern: /\bbitsadmin(?:\.exe)?\b[^\r\n]{0,160}\/transfer\b/i,
    reason: "a file fetched with a Windows background transfer",
    severity: "high",
  },
  {
    pattern:
      /\b(?:rundll32|regsvr32)(?:\.exe)?\b[^\r\n]{0,200}(?:https?:\/\/|scrobj\.dll|javascript:)/i,
    reason: "a remote scriptlet launched with a Windows system tool",
    severity: "critical",
  },
]);

const CAPTCHA_LURE_PATTERN =
  /(?:i(?:'| a)?m not a robot|verify (?:that )?you are (?:a )?human|browser verification|captcha)/i;
const SHELL_COMMAND_PATTERN =
  /\b(?:powershell|pwsh|cmd(?:\.exe)?|mshta|curl|wget|iex|invoke-(?:expression|webrequest|restmethod))\b/i;

const ENCODED_COMMAND_PATTERN = new RegExp(
  `(?:^|\\s)-e(?:nc(?:odedcommand)?|co|n)\\b\\s+["']?([A-Za-z0-9+/=]{${MIN_ENCODED_PAYLOAD_CHARS},${MAX_ENCODED_PAYLOAD_CHARS}})["']?`,
  "i",
);
const ENCODED_INDICATORS =
  /\b(?:iex|invoke-expression|downloadstring|new-object\s+net\.webclient|frombase64string|hidden|bypass)\b/i;
const ENCODED_EXECUTION_INDICATORS =
  /\b(?:iex|invoke-expression|downloadstring|new-object\s+net\.webclient)\b/i;
const BACKTICK_OR_CARET_INSERTION = /[`^]/g;
const DEOBFUSCATE_INSERTION = /([A-Za-z])[`^]+(?=[A-Za-z])/g;
const MIN_INSERTION_COUNT = 2;
const SHELL_KEYWORD = /\b(?:powershell|pwsh|cmd|mshta|iex|invoke-expression)\b/i;
const CHAR_ARRAY_PATTERN = /\[char\]\s*(?:\d+|0x[0-9a-f]+)/i;
const JOIN_OPERATOR = /-\s*join\b/i;
const FROM_BASE64_PATTERN = /frombase64string\s*\(/i;

const CODEPOINT_PAD = 4;
const UTF8_SCORE_MIN_PRINTABLE = 0.75;

export class ClipInputTooLargeError extends Error {
  readonly actualBytes: number;
  readonly limitBytes: number;

  constructor(actualBytes: number, limitBytes: number) {
    super(
      `The text is ${actualBytes} bytes, which is over the ${limitBytes}-byte limit for a clipboard check.`,
    );
    this.name = "ClipInputTooLargeError";
    this.actualBytes = actualBytes;
    this.limitBytes = limitBytes;
  }
}

export interface ClipTextScanOptions {
  readonly now?: Date;
  readonly sourceLabel?: string;
}

export interface ClipTextScanResult {
  readonly ok: boolean;
  readonly module: "clip";
  readonly findings: readonly Finding[];
  /** Visible text with every secret-shaped value replaced by its preview. */
  readonly normalizedText: string;
  readonly truncatedLineCount: number;
  readonly scannedBytes: number;
}

interface CharacterStrip {
  readonly stripped: string;
  readonly counts: ReadonlyMap<number, number>;
}

interface ObfuscationHit {
  readonly technique: string;
  readonly severity: FindingSeverity;
  readonly evidence: Readonly<Record<string, string | number | boolean | null>>;
}

function isInvisible(codePoint: number): boolean {
  return ZERO_WIDTH_CODEPOINTS.includes(codePoint);
}

function isBidi(codePoint: number): boolean {
  return (
    (codePoint >= BIDI_MIN_FIRST && codePoint <= BIDI_MAX_FIRST) ||
    (codePoint >= BIDI_MIN_SECOND && codePoint <= BIDI_MAX_SECOND)
  );
}

function isTag(codePoint: number): boolean {
  return codePoint >= TAG_MIN && codePoint <= TAG_MAX;
}

/**
 * Remove every code point that satisfies `predicate`, counting each removed
 * code point. Iterating the string with `for…of` visits astral characters once,
 * which is what the Tag block needs.
 */
function stripCodePoints(input: string, predicate: (codePoint: number) => boolean): CharacterStrip {
  const kept: string[] = [];
  const counts = new Map<number, number>();

  for (const character of input) {
    const codePoint = character.codePointAt(0);

    if (codePoint !== undefined && predicate(codePoint)) {
      counts.set(codePoint, (counts.get(codePoint) ?? 0) + 1);
      continue;
    }

    kept.push(character);
  }

  return { stripped: kept.join(""), counts };
}

function stripAnsi(input: string): CharacterStrip {
  const counts = new Map<number, number>();

  for (const match of input.matchAll(ANSI_SEQUENCE)) {
    const codePoint = match[0].codePointAt(0);

    if (codePoint !== undefined) {
      counts.set(codePoint, (counts.get(codePoint) ?? 0) + 1);
    }
  }

  return { stripped: input.replace(ANSI_SEQUENCE, ""), counts };
}

function totalCounts(counts: ReadonlyMap<number, number>): number {
  let total = 0;

  for (const count of counts.values()) {
    total += count;
  }

  return total;
}

function formatCodepoints(counts: ReadonlyMap<number, number>): string {
  const entries = [...counts.entries()].sort((left, right) => left[0] - right[0]).slice(0, MAX_EVIDENCE_CODEPOINTS);

  return entries
    .map(([codePoint, count]) => `U+${codePoint.toString(16).toUpperCase().padStart(CODEPOINT_PAD, "0")} x${count}`)
    .join(", ");
}

function lineOfIndex(text: string, index: number): number {
  if (index <= 0) {
    return 1;
  }

  let line = 1;

  for (let cursor = 0; cursor < index && cursor < text.length; cursor += 1) {
    if (text.charCodeAt(cursor) === 0x0a) {
      line += 1;
    }
  }

  return line;
}

function firstLineOf(text: string, predicate: (codePoint: number) => boolean): number {
  let line = 1;

  for (const character of text) {
    const codePoint = character.codePointAt(0);

    if (codePoint !== undefined && predicate(codePoint)) {
      return line;
    }

    if (codePoint === 0x0a) {
      line += 1;
    }
  }

  return 1;
}

function truncateDecoded(text: string): string {
  const visible = sanitizeTerminalText(text).trim();

  return visible.length > MAX_DECODED_COMMAND_BYTES
    ? visible.slice(0, MAX_DECODED_COMMAND_BYTES)
    : visible;
}

function scoreUtf8(text: string): number {
  if (text.length === 0) {
    return 0;
  }

  let printable = 0;

  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;

    if (codePoint === 0x0a || codePoint === 0x0d || codePoint === 0x09 || codePoint >= 0x20) {
      printable += 1;
    }
  }

  return printable / text.length;
}

/**
 * Decode a base64 command as UTF-16LE (PowerShell's default for
 * `-EncodedCommand`) or UTF-8, whichever yields more printable text.
 */
function decodeEncodedCommand(payload: string): string {
  const buffer = Buffer.from(payload, "base64");

  if (buffer.length === 0) {
    return "";
  }

  const asUtf16 = buffer.toString("utf16le");
  const asUtf8 = buffer.toString("utf8");

  return scoreUtf8(asUtf16) >= scoreUtf8(asUtf8) && scoreUtf8(asUtf16) >= UTF8_SCORE_MIN_PRINTABLE
    ? asUtf16
    : asUtf8;
}

function detectObfuscation(line: string): ObfuscationHit | null {
  const encoded = ENCODED_COMMAND_PATTERN.exec(line);
  const payload = encoded?.[1];

  if (payload !== undefined) {
    const decoded = decodeEncodedCommand(payload);
    const indicators = ENCODED_INDICATORS.test(decoded);
    const executes = ENCODED_EXECUTION_INDICATORS.test(decoded);
    const preview = redactSecret(truncateDecoded(decoded).slice(0, DECODED_PREVIEW_CHARS));

    return {
      technique: "encoded command (base64)",
      severity: executes || indicators ? "critical" : "high",
      evidence: {
        technique: "encoded command (base64)",
        payloadChars: payload.length,
        decodedChars: decoded.length,
        decodedPreview: preview,
        indicators: indicators ? "download or execute words decoded" : "none",
      },
    };
  }

  const insertionCount = (line.match(BACKTICK_OR_CARET_INSERTION) ?? []).length;
  const deobfuscated = line.replace(DEOBFUSCATE_INSERTION, "$1");

  if (insertionCount >= MIN_INSERTION_COUNT && SHELL_KEYWORD.test(deobfuscated)) {
    return {
      technique: "character insertion (backtick or caret)",
      severity: ENCODED_EXECUTION_INDICATORS.test(deobfuscated) ? "critical" : "high",
      evidence: {
        technique: "character insertion (backtick or caret)",
        insertions: insertionCount,
      },
    };
  }

  if (CHAR_ARRAY_PATTERN.test(line) && JOIN_OPERATOR.test(line)) {
    return {
      technique: "character codes joined at runtime",
      severity: "high",
      evidence: { technique: "character codes joined at runtime" },
    };
  }

  if (FROM_BASE64_PATTERN.test(line)) {
    return {
      technique: "base64 decoding in PowerShell",
      severity: "high",
      evidence: { technique: "base64 decoding in PowerShell" },
    };
  }

  return null;
}

/**
 * Inspect one pasted string.
 *
 * Throws `ClipInputTooLargeError` before any rule runs when the UTF-8 byte
 * length exceeds `MAX_CLIP_SCAN_BYTES`.
 */
export function scanClipboardText(
  input: string,
  options: ClipTextScanOptions = {},
): ClipTextScanResult {
  const scannedBytes = utf8ByteLength(input);

  if (scannedBytes > MAX_CLIP_SCAN_BYTES) {
    throw new ClipInputTooLargeError(scannedBytes, MAX_CLIP_SCAN_BYTES);
  }

  const now = options.now ?? new Date();
  const subject = options.sourceLabel ?? "Copied text";
  const findings: Finding[] = [];

  function push(finding: Finding): boolean {
    if (findings.length >= MAX_CLIP_FINDINGS) {
      return false;
    }

    findings.push(finding);
    return true;
  }

  const invisible = stripCodePoints(input, isInvisible);
  const bidi = stripCodePoints(invisible.stripped, isBidi);
  const tags = stripCodePoints(bidi.stripped, isTag);
  const ansi = stripAnsi(tags.stripped);
  const visibleText = ansi.stripped;

  if (invisible.counts.size > 0) {
    const executable = EXECUTABLE_HINT.test(invisible.stripped);

    push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.HIDDEN_UNICODE,
        severity: executable ? "high" : "medium",
        subject,
        detail: "Invisible formatting characters were removed from the copied text.",
        evidence: {
          count: totalCounts(invisible.counts),
          codepoints: formatCodepoints(invisible.counts),
          hidesExecutableText: executable,
        },
        location: { line: firstLineOf(input, isInvisible) },
        now,
      }),
    );
  }

  if (bidi.counts.size > 0) {
    push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.BIDI_OVERRIDE,
        severity: "high",
        subject,
        detail: "Bidirectional control characters were removed from the copied text.",
        evidence: {
          count: totalCounts(bidi.counts),
          codepoints: formatCodepoints(bidi.counts),
        },
        location: { line: firstLineOf(input, isBidi) },
        now,
      }),
    );
  }

  if (tags.counts.size > 0) {
    push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.UNICODE_TAG,
        severity: "high",
        subject,
        detail: "Unicode Tag block characters were removed from the copied text.",
        evidence: {
          count: totalCounts(tags.counts),
          codepoints: formatCodepoints(tags.counts),
        },
        location: { line: firstLineOf(input, isTag) },
        now,
      }),
    );
  }

  if (ansi.counts.size > 0) {
    const ansiLine = firstLineOf(input, (codePoint) => codePoint === 0x1b || codePoint === 0x9b);

    push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.ANSI_ESCAPE,
        severity: "high",
        subject,
        detail: "Terminal escape sequences were removed from the copied text.",
        evidence: {
          count: totalCounts(ansi.counts),
          codepoints: formatCodepoints(ansi.counts),
        },
        location: { line: ansiLine },
        now,
      }),
    );
  }

  let truncatedLineCount = 0;
  let findingLimitReached = false;

  const lines = visibleText.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    if (findingLimitReached) {
      break;
    }

    const rawLine = lines[index] ?? "";
    const truncated = truncateForRegex(rawLine, MAX_SCAN_LINE_LENGTH);

    if (truncated.truncated) {
      truncatedLineCount += 1;
    }

    const line = truncated.text;
    const lineNumber = index + 1;

    if (line.trim().length === 0) {
      continue;
    }

    for (const match of evaluateSecretRules(line)) {
      const added = push(
        createClipFinding({
          ruleId: CLIP_RULE_IDS.EMBEDDED_SECRET,
          severity: "medium",
          subject,
          detail: "A secret-shaped value was found and replaced with a short preview.",
          evidence: {
            preview: match.preview,
            secretRuleId: match.ruleId,
            secretType: match.ruleName,
            entropyBits: match.entropyBits,
          },
          location: { line: lineNumber },
          now,
        }),
      );

      if (!added) {
        findingLimitReached = true;
        break;
      }
    }

    if (findingLimitReached) {
      break;
    }

    const clickfix = CLICKFIX_PATTERNS.find((candidate) => candidate.pattern.test(line));

    if (clickfix !== undefined) {
      const added = push(
        createClipFinding({
          ruleId: CLIP_RULE_IDS.CLICKFIX,
          severity: clickfix.severity,
          subject,
          detail: `The text contains ${clickfix.reason}.`,
          evidence: {
            pattern: clickfix.reason,
            line: lineNumber,
          },
          location: { line: lineNumber },
          now,
        }),
      );

      if (!added) {
        findingLimitReached = true;
        break;
      }
    }

    const obfuscation = detectObfuscation(line);

    if (obfuscation !== null) {
      const added = push(
        createClipFinding({
          ruleId: CLIP_RULE_IDS.OBFUSCATED_COMMAND,
          severity: obfuscation.severity,
          subject,
          detail: `The text uses ${obfuscation.technique}.`,
          evidence: obfuscation.evidence,
          location: { line: lineNumber },
          now,
        }),
      );

      if (!added) {
        findingLimitReached = true;
        break;
      }
    }
  }

  if (
    !findingLimitReached &&
    CAPTCHA_LURE_PATTERN.test(visibleText) &&
    SHELL_COMMAND_PATTERN.test(visibleText)
  ) {
    const lureLine = lineOfText(visibleText, CAPTCHA_LURE_PATTERN);

    push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.CLICKFIX,
        severity: "critical",
        subject,
        detail: "The text combines a fake browser-verification prompt with a shell command.",
        evidence: {
          pattern: "fake verification prompt with a shell command",
          line: lureLine,
        },
        location: { line: lureLine },
        now,
      }),
    );
  }

  findings.sort((left, right) => {
    if (left.ruleId !== right.ruleId) {
      return left.ruleId < right.ruleId ? -1 : 1;
    }

    return (left.location?.line ?? 0) - (right.location?.line ?? 0);
  });

  return {
    ok: findings.length === 0,
    module: "clip",
    findings,
    normalizedText: redactSecretsInText(visibleText),
    truncatedLineCount,
    scannedBytes,
  };
}

/** Line number of the first match of `pattern`, for a multi-line lure check. */
function lineOfText(text: string, pattern: RegExp): number {
  const match = pattern.exec(text);

  return match === null ? 1 : lineOfIndex(text, match.index);
}
