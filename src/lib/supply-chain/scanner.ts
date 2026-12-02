/**
 * Scan orchestration shared by `slopguard check` and `slopguard audit`.
 *
 * The manifest path is resolved inside `repoRoot` and rejected if it escapes by
 * traversal, by absolute path or through a symlink. Package names are validated
 * locally before the client is called, so an invalid name costs no request.
 */

import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, resolve, sep } from "node:path";

import {
  AUDIT_SCHEMA_VERSION,
  EXIT_CODES,
  MAX_MANIFEST_BYTES,
  WINDOWS_RESERVED_DEVICE_NAMES,
  type ExitCode,
} from "@/lib/constants/security";
import { appendSupplyChainScans } from "@/lib/store/audit-store";
import type {
  AuditStore,
  RegistryClient,
  SupplyChainManifestRejection,
  SupplyChainReportEntry,
  SupplyChainScanRecord,
  SupplyChainScanReport,
} from "@/types/slopguard";

import { validatePackageName } from "./package-validator";
import { scorePackageSupplyChain } from "./scorer";

export const DEFAULT_MANIFEST_FILENAME = "package.json";

/** Both dependency groups are scored; `devDependencies` ship nothing to users. */
export const SCANNED_DEPENDENCY_FIELDS = ["dependencies", "optionalDependencies"] as const;

export type ManifestPathResult =
  | { ok: true; manifestPath: string }
  | { ok: false; reason: string };

export type ManifestDependenciesResult =
  | { ok: true; manifestPath: string; dependencies: string[] }
  | { ok: false; reason: string };

export interface SupplyChainScanOptions {
  source: "check" | "audit";
  packageNames: readonly string[];
  repoRoot: string;
  offline: boolean;
  client: RegistryClient;
  /** Frozen age clock; `--offline` passes the mock reference instant. */
  scoringNow?: Date;
  persist?: boolean;
}

export interface SupplyChainScanOutcome {
  report: SupplyChainScanReport;
  records: SupplyChainScanRecord[];
  store: AuditStore | null;
}

const IS_WINDOWS = process.platform === "win32";

/** Windows paths compare case-insensitively; POSIX paths do not. */
function comparablePath(value: string): string {
  return IS_WINDOWS ? value.toLowerCase() : value;
}

/** `CON`, `NUL`, `com1.txt` … resolve to hardware on Windows, never a file. */
function isReservedWindowsDeviceName(fileName: string): boolean {
  if (!IS_WINDOWS) {
    return false;
  }

  const stem = fileName.split(".")[0]?.toUpperCase() ?? "";

  return (WINDOWS_RESERVED_DEVICE_NAMES as readonly string[]).includes(stem);
}

function isStrictlyInside(root: string, candidate: string): boolean {
  const relativePath = relative(comparablePath(root), comparablePath(candidate));

  if (relativePath.length === 0 || isAbsolute(relativePath)) {
    return false;
  }

  return relativePath !== ".." && !relativePath.startsWith(`..${sep}`);
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "unknown failure";
}

/**
 * Resolve a manifest path that is guaranteed to be a file inside `repoRoot`.
 *
 * UNC prefixes are refused outright, containment is checked twice — once on the
 * written path and once on the real path — so neither `..` segments nor a
 * symlink can point the scanner outside the repository.
 */
export function resolveManifestPath(manifestPath: string, repoRoot: string): ManifestPathResult {
  if (typeof manifestPath !== "string" || manifestPath.length === 0) {
    return { ok: false, reason: "a manifest path is required" };
  }

  if (manifestPath.startsWith("\\\\") || manifestPath.startsWith("//")) {
    return { ok: false, reason: "UNC paths are not accepted" };
  }

  const root = resolve(repoRoot);
  const candidate = resolve(root, manifestPath);

  if (!isStrictlyInside(root, candidate)) {
    return { ok: false, reason: `the manifest must live inside ${root}` };
  }

  const fileName = candidate.slice(candidate.lastIndexOf(sep) + 1);

  if (isReservedWindowsDeviceName(fileName)) {
    return { ok: false, reason: `${fileName} is a reserved device name, not a file` };
  }

  if (!existsSync(candidate)) {
    return { ok: false, reason: `no manifest found at ${candidate}` };
  }

  const stats = statSync(candidate);

  if (!stats.isFile()) {
    return { ok: false, reason: `the manifest at ${candidate} is not a file` };
  }

  if (stats.size > MAX_MANIFEST_BYTES) {
    return {
      ok: false,
      reason: `the manifest at ${candidate} exceeds ${MAX_MANIFEST_BYTES} bytes`,
    };
  }

  let realRoot: string;
  let realCandidate: string;

  try {
    realRoot = realpathSync(root);
    realCandidate = realpathSync(candidate);
  } catch (error) {
    return { ok: false, reason: `the manifest could not be resolved: ${describeError(error)}` };
  }

  if (!isStrictlyInside(realRoot, realCandidate)) {
    return { ok: false, reason: "the manifest resolves outside the repository root" };
  }

  return { ok: true, manifestPath: candidate };
}

/** Read `dependencies` and `optionalDependencies` names, deduplicated and sorted. */
export function readManifestDependencies(
  manifestPath: string,
  repoRoot: string,
): ManifestDependenciesResult {
  const resolved = resolveManifestPath(manifestPath, repoRoot);

  if (!resolved.ok) {
    return resolved;
  }

  let payload: unknown;

  try {
    const text = readFileSync(resolved.manifestPath, "utf8");
    // Windows editors happily save a UTF-8 BOM; JSON.parse rejects it.
    const withoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

    payload = JSON.parse(withoutBom);
  } catch (error) {
    return {
      ok: false,
      reason: `the manifest at ${resolved.manifestPath} is not valid JSON: ${describeError(error)}`,
    };
  }

  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return { ok: false, reason: "the manifest root must be a JSON object" };
  }

  const record = payload as Record<string, unknown>;
  const names = new Set<string>();

  for (const field of SCANNED_DEPENDENCY_FIELDS) {
    const group = record[field];

    if (group === undefined) {
      continue;
    }

    if (typeof group !== "object" || group === null || Array.isArray(group)) {
      return { ok: false, reason: `${field} must be an object` };
    }

    for (const name of Object.keys(group)) {
      names.add(name);
    }
  }

  return { ok: true, manifestPath: resolved.manifestPath, dependencies: [...names].sort() };
}

/**
 * Score every accepted package in order and persist the records atomically.
 *
 * Exit code precedence: a rejected name is a runtime error (2), a blocked
 * package is a policy violation (1), otherwise the scan passes (0).
 */
export async function runSupplyChainScan(
  options: SupplyChainScanOptions,
): Promise<SupplyChainScanOutcome> {
  const { source, packageNames, repoRoot, offline, client, scoringNow, persist = true } = options;

  const rejected: SupplyChainManifestRejection[] = [];
  const accepted: string[] = [];
  const seen = new Set<string>();

  for (const candidate of packageNames) {
    const validation = validatePackageName(candidate);

    if (!validation.valid) {
      rejected.push({ packageName: validation.packageName, reason: validation.reason });
      continue;
    }

    if (seen.has(validation.packageName)) {
      continue;
    }

    seen.add(validation.packageName);
    accepted.push(validation.packageName);
  }

  const results: SupplyChainReportEntry[] = [];
  const records: SupplyChainScanRecord[] = [];
  const scannedAt = new Date().toISOString();

  for (const packageName of accepted) {
    const metadata = await client.fetchPackageMetadata(packageName);
    const scored = scorePackageSupplyChain(
      metadata,
      scoringNow === undefined ? {} : { now: scoringNow },
    );

    results.push({
      packageName,
      version: metadata.version,
      score: scored.score,
      severity: scored.severity,
      blocked: scored.blocked,
      signals: scored.signals,
      typosquatTarget: scored.typosquatTarget,
      levenshteinDistance: scored.levenshteinDistance,
    });

    records.push({
      id: randomUUID(),
      scannedAt,
      source,
      offline,
      packageName,
      version: metadata.version,
      score: scored.score,
      severity: scored.severity,
      blocked: scored.blocked,
      signals: scored.signals,
      typosquatTarget: scored.typosquatTarget,
      levenshteinDistance: scored.levenshteinDistance,
    });
  }

  const blocked = results.filter((result) => result.blocked).length;
  const highestScore = results.reduce((highest, result) => Math.max(highest, result.score), 0);

  const exitCode: ExitCode =
    rejected.length > 0
      ? EXIT_CODES.RUNTIME_ERROR
      : blocked > 0
        ? EXIT_CODES.POLICY_VIOLATION
        : EXIT_CODES.PASS;

  const report: SupplyChainScanReport = {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    command: source,
    offline,
    results,
    rejected,
    summary: {
      total: accepted.length + rejected.length,
      scanned: results.length,
      rejected: rejected.length,
      blocked,
      highestScore,
    },
    exitCode,
  };

  let store: AuditStore | null = null;

  if (persist && records.length > 0) {
    store = appendSupplyChainScans(records, repoRoot);
  }

  return { report, records, store };
}
