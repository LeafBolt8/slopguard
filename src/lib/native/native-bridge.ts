/**
 * TypeScript bridge to the C# 5 helper binaries.
 *
 * The two native programs are compiled from `native/*.cs` with the in-box C#
 * compiler, then driven through `safeExecFile`: argument arrays, `shell: false`,
 * scrubbed environment and a bounded timeout. Nothing here ever builds a command
 * string.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { safeExecFile } from "@/lib/core/safe-spawn";

export const CSC_PATH = "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe";
export const NATIVE_SOURCE_DIR = fileURLToPath(new URL("../../../native", import.meta.url));
export const NATIVE_BIN_DIR = join(NATIVE_SOURCE_DIR, "bin");
export const LAUNCHER_SOURCE = join(NATIVE_SOURCE_DIR, "WonderGuard.cs");
export const HELPER_SOURCE = join(NATIVE_SOURCE_DIR, "WgHelper.cs");
export const LAUNCHER_EXE_NAME = "WonderGuard.exe";
export const HELPER_EXE_NAME = "wg-helper.exe";
export const CSC_LANGUAGE_VERSION = "5";
export const NATIVE_COMPILE_TIMEOUT_MS = 120_000;
export const NATIVE_HELPER_TIMEOUT_MS = 30_000;
export const NATIVE_HELPER_MAX_BUFFER_BYTES = 4 * 1024 * 1024;

const CSC_BASE_ARGS: readonly string[] = Object.freeze([
  "/nologo",
  "/warnaserror",
  `/langversion:${CSC_LANGUAGE_VERSION}`,
]);

export interface NativeBinaryBuildOptions {
  readonly outDir?: string;
}

export interface NativeBinaryBuild {
  readonly wonderGuardPath: string;
  readonly helperPath: string;
  readonly sha256: {
    readonly wonderGuard: string;
    readonly helper: string;
  };
}

export interface NativeHelperOptions {
  readonly helperPath?: string;
  readonly timeoutMs?: number;
}

export interface NativeHelperResult {
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number;
}

export interface FileStreamEntry {
  readonly name: string;
  readonly size: number;
}

export interface MotwInfo {
  readonly present: boolean;
  readonly zoneId: number | null;
  readonly referrerUrl: string | null;
  readonly hostUrl: string | null;
}

export interface FileStreamsReport {
  readonly ok: boolean;
  readonly path: string;
  readonly streams: readonly FileStreamEntry[];
  readonly motw: MotwInfo;
}

export type TrustStatus = "trusted" | "unsigned" | "invalid_signature" | "untrusted";

export interface TrustReport {
  readonly ok: boolean;
  readonly path: string;
  readonly status: TrustStatus;
  readonly win32Status: number;
}

export interface LocalSocketListener {
  readonly protocol: "tcp" | "udp";
  readonly localAddress: string;
  readonly localPort: number;
  readonly pid: number;
  readonly processName: string;
}

export interface SocketReport {
  readonly ok: boolean;
  readonly listeners: readonly LocalSocketListener[];
}

export class NativeBuildError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "NativeBuildError";
  }
}

export class NativeHelperError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "NativeHelperError";
  }
}

function sha256OfFile(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function compileSource(source: string, output: string, target: "winexe" | "exe"): void {
  const result = safeExecFile(
    CSC_PATH,
    [...CSC_BASE_ARGS, `/target:${target}`, `/out:${output}`, source],
    {
      timeoutMs: NATIVE_COMPILE_TIMEOUT_MS,
      maxBufferBytes: NATIVE_HELPER_MAX_BUFFER_BYTES,
    },
  );

  if (result.exitCode !== 0) {
    throw new NativeBuildError(
      `the C# 5 compiler failed for ${source}: ${result.stderr.trim() || result.stdout.trim() || "no output"}`,
    );
  }

  if (!existsSync(output)) {
    throw new NativeBuildError(`the compiler reported success but ${output} is missing`);
  }
}

/** Compile both native programs and return their paths and SHA-256 digests. */
export function compileNativeBinaries(
  options: NativeBinaryBuildOptions = {},
): NativeBinaryBuild {
  const outDir = resolve(options.outDir ?? NATIVE_BIN_DIR);

  mkdirSync(outDir, { recursive: true });

  const wonderGuardPath = join(outDir, LAUNCHER_EXE_NAME);
  const helperPath = join(outDir, HELPER_EXE_NAME);

  compileSource(LAUNCHER_SOURCE, wonderGuardPath, "winexe");
  compileSource(HELPER_SOURCE, helperPath, "exe");

  return {
    wonderGuardPath,
    helperPath,
    sha256: {
      wonderGuard: sha256OfFile(wonderGuardPath),
      helper: sha256OfFile(helperPath),
    },
  };
}

export function resolveHelperPath(options: NativeHelperOptions = {}): string {
  return options.helperPath ?? join(NATIVE_BIN_DIR, HELPER_EXE_NAME);
}

/** Run `wg-helper.exe` with an argument array and no shell. */
export function runNativeHelper(
  args: readonly string[],
  options: NativeHelperOptions = {},
): NativeHelperResult {
  const helperPath = resolveHelperPath(options);

  if (!existsSync(helperPath)) {
    throw new NativeHelperError(
      `wg-helper.exe is missing at ${helperPath}; run "npm run build:native" first`,
    );
  }

  const result = safeExecFile(helperPath, args, {
    timeoutMs: options.timeoutMs ?? NATIVE_HELPER_TIMEOUT_MS,
    maxBufferBytes: NATIVE_HELPER_MAX_BUFFER_BYTES,
  });

  return {
    stdout: result.stdout,
    stderr: result.stderr,
    exitCode: result.exitCode ?? 3,
  };
}

function parseHelperOutput<T>(result: NativeHelperResult, command: string): T {
  const text = result.stdout.trim();

  if (text.length === 0) {
    throw new NativeHelperError(
      `wg-helper.exe ${command} printed nothing${result.stderr.trim().length > 0 ? `: ${result.stderr.trim()}` : ""}`,
    );
  }

  try {
    const parsed = JSON.parse(text) as unknown;

    if (typeof parsed !== "object" || parsed === null) {
      throw new Error("not an object");
    }

    return parsed as T;
  } catch {
    throw new NativeHelperError(`wg-helper.exe ${command} did not print JSON: ${text.slice(0, 200)}`);
  }
}

/** Read alternate data streams and Mark-of-the-Web for one file. */
export function inspectFileStreams(
  filePath: string,
  options: NativeHelperOptions = {},
): FileStreamsReport {
  const result = runNativeHelper(["streams", filePath], options);
  const report = parseHelperOutput<FileStreamsReport>(result, "streams");

  if (report.ok !== true) {
    throw new NativeHelperError(`wg-helper.exe streams refused ${filePath}`);
  }

  return report;
}

/** Read Windows' signature verdict for one file. */
export function verifyFileTrust(
  filePath: string,
  options: NativeHelperOptions = {},
): TrustReport {
  return parseHelperOutput<TrustReport>(
    runNativeHelper(["verify-trust", filePath], options),
    "verify-trust",
  );
}

/** List active IPv4 TCP listeners and UDP endpoints. */
export function listLocalSockets(options: NativeHelperOptions = {}): SocketReport {
  const result = runNativeHelper(["sockets"], options);
  const report = parseHelperOutput<SocketReport>(result, "sockets");

  if (report.ok !== true || !Array.isArray(report.listeners)) {
    throw new NativeHelperError("wg-helper.exe sockets returned no listener list");
  }

  return report;
}
