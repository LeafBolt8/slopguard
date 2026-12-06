/**
 * The only way Wonder Guard starts another process.
 *
 * Three guarantees, enforced here rather than by review:
 *   1. `shell: false` always. Arguments are an array and are never joined into
 *      a command line, so `; rm -rf /` inside an argument stays an argument.
 *   2. The child never inherits an injection vector. `NODE_OPTIONS`,
 *      `NODE_INSPECT`, `LD_PRELOAD`, `LD_LIBRARY_PATH`, `DYLD_INSERT_LIBRARIES`
 *      and `ELECTRON_RUN_AS_NODE` are removed from the environment it sees.
 *   3. Every call is bounded: a default 10 s timeout and a 2 MiB output ceiling.
 */

import { spawnSync } from "node:child_process";

export const SAFE_SPAWN_DEFAULT_TIMEOUT_MS = 10_000;
export const SAFE_SPAWN_MAX_BUFFER_BYTES = 2 * 1024 * 1024;

/** Environment variables that can turn a harmless child into an attacker's child. */
export const DANGEROUS_ENV_VARS: readonly string[] = Object.freeze([
  "NODE_OPTIONS",
  "NODE_INSPECT",
  "LD_PRELOAD",
  "LD_LIBRARY_PATH",
  "DYLD_INSERT_LIBRARIES",
  "ELECTRON_RUN_AS_NODE",
]);

export type SpawnEnvironment = Readonly<Record<string, string | undefined>>;

export interface SafeSpawnOptions {
  readonly cwd?: string;
  readonly timeoutMs?: number;
  readonly maxBufferBytes?: number;
  /** Base environment. Defaults to `process.env`; always scrubbed. */
  readonly env?: SpawnEnvironment;
  /** Forbidden by type: there is no safe reason to hand a shell a string. */
  readonly shell?: never;
}

export interface SafeSpawnResult {
  readonly stdout: string;
  readonly stderr: string;
  /** `null` when the child was killed (timeout or signal). */
  readonly exitCode: number | null;
  readonly signal: NodeJS.Signals | null;
  readonly timedOut: boolean;
}

/** Copy an environment without the injection vectors. */
export function scrubEnvironment(source: SpawnEnvironment = process.env): NodeJS.ProcessEnv {
  const cleaned = { ...source } as NodeJS.ProcessEnv;

  for (const name of DANGEROUS_ENV_VARS) {
    delete cleaned[name];
  }

  return cleaned;
}

/**
 * Run a program with an argument array and no shell.
 *
 * Never throws for a non-zero exit, a signal or a timeout: the caller decides
 * what a failure means. A missing executable is reported the same way, with
 * `exitCode: null` and the error text on `stderr`.
 */
export function safeExecFile(
  command: string,
  args: readonly string[],
  options: SafeSpawnOptions = {},
): SafeSpawnResult {
  const result = spawnSync(command, [...args], {
    cwd: options.cwd,
    env: scrubEnvironment(options.env ?? process.env),
    shell: false,
    encoding: "utf8",
    timeout: options.timeoutMs ?? SAFE_SPAWN_DEFAULT_TIMEOUT_MS,
    maxBuffer: options.maxBufferBytes ?? SAFE_SPAWN_MAX_BUFFER_BYTES,
    windowsHide: true,
  });

  const errorCode = (result.error as NodeJS.ErrnoException | undefined)?.code;
  const timedOut = errorCode === "ETIMEDOUT";
  const exitCode = typeof result.status === "number" ? result.status : null;
  const stderr =
    typeof result.stderr === "string" && result.stderr.length > 0
      ? result.stderr
      : result.error === undefined
        ? ""
        : `${result.error.message}\n`;

  return {
    stdout: typeof result.stdout === "string" ? result.stdout : "",
    stderr,
    exitCode,
    signal: result.signal ?? null,
    timedOut,
  };
}
