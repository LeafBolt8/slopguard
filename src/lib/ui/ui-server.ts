/**
 * `slopguard ui` server launcher.
 *
 * Pure argument resolution is separated from process spawning so the port and
 * host contract is unit-testable without starting Next.js:
 *
 *   - host is always `127.0.0.1`; `0.0.0.0` is never emitted;
 *   - the port must be an integer in the valid TCP range;
 *   - the CLI prints `http://127.0.0.1:<port>` before the server starts serving.
 */

import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import {
  BROWSER_OPEN_TIMEOUT_MS,
  DEFAULT_OPEN_BROWSER,
  DEFAULT_UI_PORT,
  MAX_TCP_PORT,
  MIN_TCP_PORT,
  UI_HOST,
  UI_READY_POLL_INTERVAL_MS,
  UI_READY_PROBE_PATH,
  UI_READY_TIMEOUT_MS,
} from "@/lib/constants/ui";

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));

/**
 * Walk up from the compiled module to the nearest directory holding
 * `package.json`. The module lives at `src/lib/ui`, so a fixed `../..` would stop
 * at `src/` and look for `src/node_modules/next` — the repository root is the
 * only place where `node_modules/next/dist/bin/next` exists.
 */
export function findPackageRoot(startDirectory: string): string {
  let current = resolve(startDirectory);

  for (;;) {
    if (existsSync(join(current, "package.json"))) {
      return current;
    }

    const parent = dirname(current);

    if (parent === current) {
      return resolve(startDirectory);
    }

    current = parent;
  }
}

/** Repository root: the directory that owns `node_modules` and `package.json`. */
export const PACKAGE_ROOT = findPackageRoot(MODULE_DIRECTORY);

export const NEXT_BIN_PATH = join(PACKAGE_ROOT, "node_modules", "next", "dist", "bin", "next");

const EXIT_SUCCESS = 0;
const EXIT_RUNTIME_ERROR = 2;

const DECIMAL_RADIX = 10;

export type UiPortResolution = { ok: true; port: number } | { ok: false; reason: string };

/** Validate `--port`; absent means the documented default. */
export function resolveUiPort(rawPort: string | undefined): UiPortResolution {
  if (rawPort === undefined) {
    return { ok: true, port: DEFAULT_UI_PORT };
  }

  const trimmed = rawPort.trim();

  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, reason: `--port must be a positive integer, received "${trimmed}"` };
  }

  const port = Number.parseInt(trimmed, DECIMAL_RADIX);

  if (!Number.isSafeInteger(port) || port < MIN_TCP_PORT || port > MAX_TCP_PORT) {
    return {
      ok: false,
      reason: `--port must be between ${MIN_TCP_PORT} and ${MAX_TCP_PORT}, received ${trimmed}`,
    };
  }

  return { ok: true, port };
}

/** Next.js start arguments: loopback host, explicit port, nothing else. */
export function buildNextStartArgs(port: number): string[] {
  return [NEXT_BIN_PATH, "start", "-H", UI_HOST, "-p", String(port)];
}

export function buildUiUrl(port: number): string {
  return `http://${UI_HOST}:${port}`;
}

/** `--open` / `--no-open` resolve to "open unless explicitly disabled". */
export function resolveOpenBrowser(open: boolean | undefined): boolean {
  return open === undefined ? DEFAULT_OPEN_BROWSER : open;
}

export function parseUiOpenFlag(argv: readonly string[]): boolean {
  const parsed = parseArgs({
    args: [...argv],
    strict: false,
    allowPositionals: true,
    allowNegative: true,
    options: { open: { type: "boolean" as const } },
  });

  const open = parsed.values.open;

  return resolveOpenBrowser(typeof open === "boolean" ? open : undefined);
}

/**
 * Exactly `http://127.0.0.1:<port>`. A loopback name that resolves elsewhere,
 * another host, `https`, a path or a fragment is refused before any process is
 * started: the launcher only ever opens the local dashboard it just spawned.
 */
const LOOPBACK_BROWSER_URL_PATTERN = /^http:\/\/127\.0\.0\.1:(\d{1,5})$/;

export function isLoopbackBrowserUrl(url: string): boolean {
  const match = LOOPBACK_BROWSER_URL_PATTERN.exec(url.trim());

  if (match === null) {
    return false;
  }

  const port = Number.parseInt(match[1] ?? "", DECIMAL_RADIX);

  return Number.isSafeInteger(port) && port >= MIN_TCP_PORT && port <= MAX_TCP_PORT;
}

export type BrowserOpener = (url: string) => void;

/**
 * Windows default-browser launch. `cmd.exe` is invoked with an argument array
 * and `shell: false`, so the URL can never become a command line; the empty
 * title argument keeps `start` from treating the URL as a window title.
 */
const DEFAULT_BROWSER_LAUNCH_ARGS = ["/c", "start", ""] as const;

function defaultBrowserOpener(url: string): void {
  execFileSync("cmd.exe", [...DEFAULT_BROWSER_LAUNCH_ARGS, url], {
    shell: false,
    windowsHide: true,
    timeout: BROWSER_OPEN_TIMEOUT_MS,
    stdio: "ignore",
  });
}

/** Open the local dashboard. Returns false (and opens nothing) for any other URL. */
export function openLoopbackBrowser(
  url: string,
  opener: BrowserOpener = defaultBrowserOpener,
): boolean {
  if (!isLoopbackBrowserUrl(url)) {
    return false;
  }

  opener(url);

  return true;
}

export interface UiReadyOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  intervalMs?: number;
}

/**
 * Poll the loopback audit route until it answers, bounded by a timeout, so the
 * browser opens on a listening server instead of a connection-refused flash.
 */
export async function waitForUiReady(
  url: string,
  options: UiReadyOptions = {},
): Promise<boolean> {
  if (!isLoopbackBrowserUrl(url)) {
    return false;
  }

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? UI_READY_TIMEOUT_MS;
  const intervalMs = options.intervalMs ?? UI_READY_POLL_INTERVAL_MS;
  const probeUrl = `${url}${UI_READY_PROBE_PATH}`;
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    try {
      const response = await fetchImpl(probeUrl, {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(intervalMs),
      });

      if (response.ok) {
        return true;
      }
    } catch {
      // Not listening yet (or the probe timed out); poll again until the deadline.
    }

    if (Date.now() >= deadline) {
      return false;
    }

    await new Promise((resolveTick) => setTimeout(resolveTick, intervalMs));
  }
}

export interface UiServerHandle {
  url: string;
  child: ChildProcess;
}

export interface StartUiServerOptions {
  port: number;
  cwd?: string;
  spawnImpl?: typeof spawn;
}

export function startUiServer(options: StartUiServerOptions): UiServerHandle {
  const spawnImpl = options.spawnImpl ?? spawn;
  const args = buildNextStartArgs(options.port);
  const [command, ...rest] = args;

  const child = spawnImpl(process.execPath, [command ?? NEXT_BIN_PATH, ...rest], {
    cwd: options.cwd ?? process.cwd(),
    stdio: "inherit",
    shell: false,
    env: { ...process.env, NODE_ENV: "production" },
  });

  return { url: buildUiUrl(options.port), child };
}

/** Resolve once the server process exits; a spawn failure is exit code 2. */
export function waitForUiServer(child: ChildProcess): Promise<number> {
  return new Promise((resolveExit) => {
    child.once("error", () => resolveExit(EXIT_RUNTIME_ERROR));
    child.once("exit", (code: number | null, signal: NodeJS.Signals | null) => {
      if (signal !== null) {
        resolveExit(EXIT_SUCCESS);
        return;
      }

      resolveExit(code ?? EXIT_RUNTIME_ERROR);
    });
  });
}
