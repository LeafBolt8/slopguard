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

import { spawn, type ChildProcess } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { DEFAULT_UI_PORT, MAX_TCP_PORT, MIN_TCP_PORT, UI_HOST } from "@/lib/constants/ui";

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));

const PACKAGE_ROOT = resolve(MODULE_DIRECTORY, "..", "..");

const NEXT_BIN_PATH = join(PACKAGE_ROOT, "node_modules", "next", "dist", "bin", "next");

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
