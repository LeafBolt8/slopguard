import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  AUDIT_SCHEMA_VERSION,
  MAX_AUDIT_RECORDS,
  MAX_BENCHMARK_RUNS,
} from "@/lib/constants/security";
import type {
  AuditStore,
  BenchmarkSummary,
  SecretScanRecord,
  SupplyChainScanRecord,
} from "@/types/slopguard";

export interface AuditPaths {
  repoRoot: string;
  auditDir: string;
  auditFile: string;
  tempFile: string;
}

export function resolveAuditPaths(repoRoot: string = process.cwd()): AuditPaths {
  const root = resolve(repoRoot);
  const auditDir = join(root, ".slopguard");

  return {
    repoRoot: root,
    auditDir,
    auditFile: join(auditDir, "audit.json"),
    tempFile: join(auditDir, "audit.json.tmp"),
  };
}

export function createEmptyAuditStore(now: Date = new Date()): AuditStore {
  const timestamp = now.toISOString();

  return {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
    supplyChainScans: [],
    secretScans: [],
    benchmarkRuns: [],
  };
}

function capNewestFirst<T>(records: readonly T[], limit: number): T[] {
  return records.slice(0, limit);
}

function isRecordArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/**
 * Validate a parsed JSON payload into an AuditStore.
 * Missing, corrupt or version-mismatched payloads fall back to a fresh store.
 */
function normalizeStore(raw: unknown, now: Date): AuditStore {
  if (typeof raw !== "object" || raw === null) {
    return createEmptyAuditStore(now);
  }

  const candidate = raw as Record<string, unknown>;

  if (candidate.schemaVersion !== AUDIT_SCHEMA_VERSION) {
    return createEmptyAuditStore(now);
  }

  const fresh = createEmptyAuditStore(now);

  return {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    createdAt: asString(candidate.createdAt, fresh.createdAt),
    updatedAt: asString(candidate.updatedAt, fresh.updatedAt),
    supplyChainScans: isRecordArray(candidate.supplyChainScans)
      ? capNewestFirst(candidate.supplyChainScans as SupplyChainScanRecord[], MAX_AUDIT_RECORDS)
      : [],
    secretScans: isRecordArray(candidate.secretScans)
      ? capNewestFirst(candidate.secretScans as SecretScanRecord[], MAX_AUDIT_RECORDS)
      : [],
    benchmarkRuns: isRecordArray(candidate.benchmarkRuns)
      ? capNewestFirst(candidate.benchmarkRuns as BenchmarkSummary[], MAX_BENCHMARK_RUNS)
      : [],
  };
}

/**
 * Read the audit store. Never throws: a missing file, a truncated payload or a
 * schema mismatch all resolve to a valid store for the current schema.
 *
 * A stray `audit.json.tmp` is an interrupted write and is discarded.
 */
export function readAuditStore(repoRoot: string = process.cwd(), now: Date = new Date()): AuditStore {
  const paths = resolveAuditPaths(repoRoot);

  if (existsSync(paths.tempFile)) {
    rmSync(paths.tempFile, { force: true });
  }

  if (!existsSync(paths.auditFile)) {
    return createEmptyAuditStore(now);
  }

  try {
    const raw = readFileSync(paths.auditFile, "utf8");
    return normalizeStore(JSON.parse(raw) as unknown, now);
  } catch {
    return createEmptyAuditStore(now);
  }
}

/**
 * Persist the store atomically: write `.slopguard/audit.json.tmp`, then rename
 * over `.slopguard/audit.json` in the same directory.
 */
export function writeAuditStore(store: AuditStore, repoRoot: string = process.cwd()): AuditStore {
  const paths = resolveAuditPaths(repoRoot);
  const next: AuditStore = {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    createdAt: store.createdAt,
    updatedAt: new Date().toISOString(),
    supplyChainScans: capNewestFirst(store.supplyChainScans, MAX_AUDIT_RECORDS),
    secretScans: capNewestFirst(store.secretScans, MAX_AUDIT_RECORDS),
    benchmarkRuns: capNewestFirst(store.benchmarkRuns, MAX_BENCHMARK_RUNS),
  };

  mkdirSync(paths.auditDir, { recursive: true });
  writeFileSync(paths.tempFile, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  renameSync(paths.tempFile, paths.auditFile);

  return next;
}

/** Prepend supply-chain scan records (caller provides newest-first input). */
export function appendSupplyChainScans(
  records: readonly SupplyChainScanRecord[],
  repoRoot: string = process.cwd(),
): AuditStore {
  const store = readAuditStore(repoRoot);
  const merged = [...records, ...store.supplyChainScans];

  return writeAuditStore(
    { ...store, supplyChainScans: capNewestFirst(merged, MAX_AUDIT_RECORDS) },
    repoRoot,
  );
}

/** Prepend a single secret scan record. */
export function appendSecretScan(
  record: SecretScanRecord,
  repoRoot: string = process.cwd(),
): AuditStore {
  const store = readAuditStore(repoRoot);
  const merged = [record, ...store.secretScans];

  return writeAuditStore(
    { ...store, secretScans: capNewestFirst(merged, MAX_AUDIT_RECORDS) },
    repoRoot,
  );
}

/** Prepend a benchmark run summary. */
export function appendBenchmarkRun(
  summary: BenchmarkSummary,
  repoRoot: string = process.cwd(),
): AuditStore {
  const store = readAuditStore(repoRoot);
  const merged = [summary, ...store.benchmarkRuns];

  return writeAuditStore(
    { ...store, benchmarkRuns: capNewestFirst(merged, MAX_BENCHMARK_RUNS) },
    repoRoot,
  );
}
