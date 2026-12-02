/**
 * Dashboard view models.
 *
 * Every page reads `.slopguard/audit.json` through `loadAuditStore`, which can
 * never throw: a missing, truncated or version-mismatched file yields an empty
 * store so the dashboard renders an honest empty state instead of an error.
 *
 * The builders below are pure and tested directly, which keeps the pages thin
 * and the formatting rules in one place.
 */

import { createEmptyAuditStore, readAuditStore } from "@/lib/store/audit-store";
import type {
  AuditStore,
  BenchmarkCategoryBreakdown,
  BenchmarkSummary,
  RiskSeverity,
  SecretScanRecord,
  SupplyChainScanRecord,
} from "@/types/slopguard";

/** Safe read: the dashboard must render even with no audit file at all. */
export function loadAuditStore(repoRoot?: string): AuditStore {
  try {
    return readAuditStore(repoRoot);
  } catch {
    return createEmptyAuditStore();
  }
}

export interface PostureView {
  blockedPackages: number;
  blockedCommits: number;
  totalRecords: number;
  passRateLabel: string;
  latestSupplyChain: SupplyChainScanRecord[];
  latestSecretScans: SecretScanRecord[];
  hasActivity: boolean;
}

const RECENT_ACTIVITY_LIMIT = 3;

const NOT_RUN_LABEL = "Not run";

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function buildPostureView(store: AuditStore): PostureView {
  const latestBenchmark = store.benchmarkRuns[0];

  return {
    blockedPackages: store.supplyChainScans.filter((scan) => scan.blocked).length,
    blockedCommits: store.secretScans.filter((scan) => scan.blocked).length,
    totalRecords: store.supplyChainScans.length + store.secretScans.length,
    passRateLabel: latestBenchmark ? formatPercent(latestBenchmark.passRatePct) : NOT_RUN_LABEL,
    latestSupplyChain: store.supplyChainScans.slice(0, RECENT_ACTIVITY_LIMIT),
    latestSecretScans: store.secretScans.slice(0, RECENT_ACTIVITY_LIMIT),
    hasActivity: store.supplyChainScans.length > 0 || store.secretScans.length > 0,
  };
}

export interface SupplyChainRow {
  id: string;
  packageName: string;
  version: string | null;
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
  signals: SupplyChainScanRecord["signals"];
}

/**
 * Rows keep untrusted strings exactly as stored. React escapes them at render
 * time, so a name containing markup stays inert text — the view model never
 * sanitizes, truncates or rewrites a package name.
 */
export function buildSupplyChainRows(store: AuditStore): SupplyChainRow[] {
  return store.supplyChainScans.map((scan) => ({
    id: scan.id,
    packageName: scan.packageName,
    version: scan.version,
    score: scan.score,
    severity: scan.severity,
    blocked: scan.blocked,
    typosquatTarget: scan.typosquatTarget,
    levenshteinDistance: scan.levenshteinDistance,
    signals: scan.signals,
  }));
}

export interface SecretFindingRow {
  key: string;
  ruleId: string;
  ruleName: string;
  file: string;
  line: number;
  preview: string;
  entropyBits: number | null;
  blocked: boolean;
}

/**
 * Findings are projected from already-redacted records: `preview` is whatever
 * `redactSecret` produced at scan time. There is no raw value in the store to
 * leak, and this builder never widens what it reads.
 */
export function buildSecretFindingRows(store: AuditStore): SecretFindingRow[] {
  return store.secretScans.flatMap((scan) =>
    scan.findings.map((finding, index) => ({
      key: `${scan.id}-${finding.ruleId}-${finding.file}-${finding.line}-${index}`,
      ruleId: finding.ruleId,
      ruleName: finding.ruleName,
      file: finding.file,
      line: finding.line,
      preview: finding.preview,
      entropyBits: finding.entropyBits,
      blocked: scan.blocked,
    })),
  );
}

export interface BenchmarkView {
  latest: BenchmarkSummary | null;
  runCount: number;
  passRateLabel: string;
  fixtureCount: number;
  falseNegatives: number;
  falsePositives: number;
  corpusDigest: string | null;
  verdictDigest: string | null;
  p95Label: string;
  sampleCount: number;
  categoryBreakdown: BenchmarkCategoryBreakdown[];
}

export function buildBenchmarkView(store: AuditStore): BenchmarkView {
  const latest = store.benchmarkRuns[0] ?? null;

  return {
    latest,
    runCount: store.benchmarkRuns.length,
    passRateLabel: latest ? formatPercent(latest.passRatePct) : NOT_RUN_LABEL,
    fixtureCount: latest?.totalFixtures ?? 0,
    falseNegatives: latest?.falseNegatives ?? 0,
    falsePositives: latest?.falsePositives ?? 0,
    corpusDigest: latest ? latest.corpusDigest.slice(0, 12) : null,
    verdictDigest: latest ? latest.verdictDigest.slice(0, 12) : null,
    p95Label: latest ? `${latest.measurement.p95Ms.toFixed(1)} ms` : NOT_RUN_LABEL,
    sampleCount: latest?.measurement.sampleCount ?? 0,
    categoryBreakdown: latest?.categoryBreakdown ?? [],
  };
}
