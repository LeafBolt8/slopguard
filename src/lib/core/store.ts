/**
 * Machine-wide single-writer store.
 *
 * Layout under `%LOCALAPPDATA%\\WonderGuard\\` (or `WONDERGUARD_HOME`):
 *
 *   events/<module>.jsonl   append-only module event log, rotated at 5 MiB
 *   state/<module>.json     atomic module snapshot
 *   state/overview.json     atomic command-centre snapshot
 *
 * Exactly one writer: appends use `appendFileSync` (one `O_APPEND` open per
 * record) and snapshots are replaced by writing a PID+random temp file in the
 * same directory, then renaming it over the target. Windows refuses to replace
 * an open file, so the rename retries EPERM/EBUSY/EACCES with a fixed backoff
 * and then fails honestly instead of swallowing the error.
 */

import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import { win32 } from "node:path";

import type { GuardModuleId } from "@/lib/core/contracts";

export const HOME_ENV_VAR = "WONDERGUARD_HOME";
export const HOME_DIR_NAME = "WonderGuard";
export const EVENTS_DIR_NAME = "events";
export const STATE_DIR_NAME = "state";
export const MODULE_SNAPSHOT_FILE = (moduleId: GuardModuleId): string => `${moduleId}.json`;
export const OVERVIEW_SNAPSHOT_FILE = "overview.json";

/** 5 MiB per module log, matching the Pass 8a contract. */
export const MAX_EVENT_LOG_BYTES = 5 * 1024 * 1024;
/** Three rotated archives, oldest dropped first. */
export const MAX_EVENT_LOG_ARCHIVES = 3;

/** Fixed Windows lock backoff: 10, 25, 60, 150 ms. */
export const ATOMIC_RENAME_BACKOFF_MS = Object.freeze([10, 25, 60, 150] as const);

const RETRYABLE_RENAME_CODES: readonly string[] = Object.freeze(["EPERM", "EBUSY", "EACCES"]);

export interface WonderGuardPaths {
  readonly home: string;
  readonly eventsDir: string;
  readonly stateDir: string;
}

export interface ModuleEvent {
  readonly type: string;
  readonly summary: string;
  readonly data?: Readonly<Record<string, string | number | boolean | null>>;
}

export type ModuleEventRecord = ModuleEvent & {
  readonly module: GuardModuleId;
  readonly at: string;
};

/**
 * Resolve the store root.
 *
 * `WONDERGUARD_HOME` wins when it is set and non-empty, which is what every
 * test and every sandbox uses. Otherwise the real location is the Windows
 * per-user local app data directory.
 */
export function getWonderGuardHomeDir(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const override = env[HOME_ENV_VAR];

  if (typeof override === "string" && override.trim().length > 0) {
    return override;
  }

  const localAppData = env["LOCALAPPDATA"];
  const base =
    typeof localAppData === "string" && localAppData.trim().length > 0
      ? localAppData
      : win32.join(os.homedir(), "AppData", "Local");

  return win32.join(base, HOME_DIR_NAME);
}

export function getWonderGuardPaths(
  env: Readonly<Record<string, string | undefined>> = process.env,
): WonderGuardPaths {
  const home = getWonderGuardHomeDir(env);

  return {
    home,
    eventsDir: win32.join(home, EVENTS_DIR_NAME),
    stateDir: win32.join(home, STATE_DIR_NAME),
  };
}

export interface AtomicWriteOptions {
  /** Injected rename, so a test can simulate a Windows lock without a lock. */
  readonly renameFile?: (from: string, to: string) => void;
  /** Injected sleep, so the backoff is observable and costs nothing. */
  readonly sleep?: (ms: number) => void;
}

function sleepFor(backoffMs: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, backoffMs);
}

function isRetryableRenameError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException).code ?? "";

  return RETRYABLE_RENAME_CODES.includes(code);
}

function tempSuffix(): string {
  return `${process.pid}.${randomBytes(6).toString("hex")}`;
}

function renameWithRetry(from: string, to: string, options: AtomicWriteOptions): void {
  const renameFile = options.renameFile ?? renameSync;
  const sleep = options.sleep ?? sleepFor;

  for (let attempt = 0; ; attempt += 1) {
    try {
      renameFile(from, to);
      return;
    } catch (error) {
      const backoff = ATOMIC_RENAME_BACKOFF_MS[attempt];

      if (!isRetryableRenameError(error) || backoff === undefined) {
        throw error;
      }

      sleep(backoff);
    }
  }
}

/** Replace a JSON file atomically. Returns the path that was written. */
export function atomicWriteJson(targetPath: string, value: unknown, options: AtomicWriteOptions = {}): string {
  const directory = win32.dirname(targetPath);
  const tempPath = win32.join(directory, `${win32.basename(targetPath)}.tmp.${tempSuffix()}`);

  mkdirSync(directory, { recursive: true });
  writeFileSync(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");

  try {
    renameWithRetry(tempPath, targetPath, options);
  } catch (error) {
    rmSync(tempPath, { force: true });
    throw error;
  }

  return targetPath;
}

function safeReadJson(targetPath: string): unknown | null {
  if (!existsSync(targetPath)) {
    return null;
  }

  try {
    return JSON.parse(readFileSync(targetPath, "utf8")) as unknown;
  } catch {
    return null;
  }
}

function archivePath(file: string, index: number): string {
  return `${file}.${index}`;
}

function rotateEventLog(file: string): void {
  rmSync(archivePath(file, MAX_EVENT_LOG_ARCHIVES), { force: true });

  for (let index = MAX_EVENT_LOG_ARCHIVES - 1; index >= 1; index -= 1) {
    const from = archivePath(file, index);
    const to = archivePath(file, index + 1);

    if (existsSync(from)) {
      rmSync(to, { force: true });
      renameSync(from, to);
    }
  }

  rmSync(archivePath(file, 1), { force: true });

  if (existsSync(file)) {
    renameSync(file, archivePath(file, 1));
  }
}

/**
 * Append one event to `events/<module>.jsonl`.
 *
 * The log rotates before the write that would cross the byte ceiling, so a
 * live file never exceeds 5 MiB and at most three archives are kept.
 */
export function appendModuleEvent(
  moduleId: GuardModuleId,
  event: ModuleEvent,
  now: Date = new Date(),
  env: Readonly<Record<string, string | undefined>> = process.env,
): ModuleEventRecord {
  const paths = getWonderGuardPaths(env);
  const file = win32.join(paths.eventsDir, `${moduleId}.jsonl`);
  const record: ModuleEventRecord = { ...event, module: moduleId, at: now.toISOString() };
  const line = `${JSON.stringify(record)}\n`;
  const lineBytes = Buffer.byteLength(line, "utf8");

  mkdirSync(paths.eventsDir, { recursive: true });

  if (existsSync(file) && statSync(file).size + lineBytes > MAX_EVENT_LOG_BYTES) {
    rotateEventLog(file);
  }

  appendFileSync(file, line, "utf8");

  return record;
}

/**
 * Read a module event log.
 *
 * A partial trailing line is an interrupted append and is discarded, never
 * repaired in place.
 */
export function readModuleEvents(
  moduleId: GuardModuleId,
  env: Readonly<Record<string, string | undefined>> = process.env,
): readonly ModuleEventRecord[] {
  const paths = getWonderGuardPaths(env);
  const file = win32.join(paths.eventsDir, `${moduleId}.jsonl`);

  if (!existsSync(file)) {
    return [];
  }

  const records: ModuleEventRecord[] = [];

  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (line.trim().length === 0) {
      continue;
    }

    try {
      const parsed = JSON.parse(line) as unknown;

      if (typeof parsed === "object" && parsed !== null) {
        records.push(parsed as ModuleEventRecord);
      }
    } catch {
      // Interrupted append: drop the fragment and keep the complete records.
    }
  }

  return records;
}

export function writeModuleSnapshot(moduleId: GuardModuleId, snapshot: unknown): string {
  const paths = getWonderGuardPaths();

  return atomicWriteJson(win32.join(paths.stateDir, MODULE_SNAPSHOT_FILE(moduleId)), snapshot);
}

export function readModuleSnapshot(moduleId: GuardModuleId): unknown | null {
  const paths = getWonderGuardPaths();

  return safeReadJson(win32.join(paths.stateDir, MODULE_SNAPSHOT_FILE(moduleId)));
}

export function writeOverviewSnapshot(overview: unknown): string {
  const paths = getWonderGuardPaths();

  return atomicWriteJson(win32.join(paths.stateDir, OVERVIEW_SNAPSHOT_FILE), overview);
}

export function readOverviewSnapshot(): unknown | null {
  const paths = getWonderGuardPaths();

  return safeReadJson(win32.join(paths.stateDir, OVERVIEW_SNAPSHOT_FILE));
}
