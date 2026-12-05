/**
 * Core SlopGuard schemas.
 *
 * Shapes here are the contract for the CLI (Pass 2-3), the dashboard (Pass 4),
 * the benchmark suite (Pass 5) and the on-disk `.slopguard/audit.json` store.
 */

export type RiskSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type SupplyChainSignalCode =
  | "NON_EXISTENT_PACKAGE"
  | "DANGEROUS_LIFECYCLE_SCRIPT"
  | "TYPOSQUAT_PROXIMITY"
  | "NEW_PACKAGE_AGE"
  | "LOW_WEEKLY_DOWNLOADS"
  | "SINGLE_MAINTAINER"
  | "MISSING_REPOSITORY";

export interface SupplyChainSignal {
  code: SupplyChainSignalCode;
  weight: number;
  detail: string;
}

export interface SupplyChainScanRecord {
  id: string;
  scannedAt: string;
  source: "check" | "audit";
  offline: boolean;
  packageName: string;
  version: string | null;
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  signals: SupplyChainSignal[];
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
}

/** Machine-readable result for one scored package, safe to print as JSON. */
export interface SupplyChainReportEntry {
  packageName: string;
  version: string | null;
  score: number;
  severity: RiskSeverity;
  blocked: boolean;
  signals: SupplyChainSignal[];
  typosquatTarget: string | null;
  levenshteinDistance: number | null;
}

export interface SupplyChainManifestRejection {
  packageName: string;
  reason: string;
}

export interface SupplyChainScanSummary {
  total: number;
  scanned: number;
  rejected: number;
  blocked: number;
  highestScore: number;
}

/**
 * `--json` document. Deliberately free of ids, timestamps and durations so two
 * offline runs are byte-identical.
 */
export interface SupplyChainScanReport {
  schemaVersion: "1.0.0";
  command: "check" | "audit";
  offline: boolean;
  results: SupplyChainReportEntry[];
  rejected: SupplyChainManifestRejection[];
  summary: SupplyChainScanSummary;
  exitCode: number;
}

export type SecretRuleId =
  | "SG-SEC-001"
  | "SG-SEC-002"
  | "SG-SEC-003"
  | "SG-SEC-004"
  | "SG-SEC-005"
  | "SG-SEC-006"
  | "SG-SEC-007"
  | "SG-SEC-008"
  | "SG-SEC-009"
  | "SG-SEC-010";

export interface SecretFinding {
  ruleId: SecretRuleId;
  ruleName: string;
  file: string;
  line: number;
  preview: string;
  entropyBits: number | null;
}

export interface SecretScanRecord {
  id: string;
  scannedAt: string;
  stagedFileCount: number;
  blockedFiles: string[];
  findings: SecretFinding[];
  blocked: boolean;
}

/**
 * `slopguard scan-staged --json` document. Free of ids and timestamps so two
 * runs over the same index are byte-identical.
 */
export interface SecretScanReport {
  schemaVersion: "1.0.0";
  command: "scan-staged";
  stagedFileCount: number;
  blockedFiles: string[];
  findings: SecretFinding[];
  summary: {
    findings: number;
    blockedFiles: number;
    truncatedLines: number;
  };
  blocked: boolean;
  exitCode: number;
}

export type BenchmarkCategory =
  | "supply-chain"
  | "secrets"
  | "lifecycle"
  | "typosquat"
  | "path"
  | "entropy";

export type BenchmarkVerdict = "PASS" | "BLOCK";

export interface BenchmarkFixtureResult {
  fixtureId: string;
  name: string;
  category: BenchmarkCategory;
  expectedVerdict: BenchmarkVerdict;
  actualVerdict: BenchmarkVerdict;
  matched: boolean;
  /** Rule and signal ids the fixture is expected to produce, sorted. */
  expectedRuleIds: string[];
  detectedRuleIds: string[];
}

export interface BenchmarkCategoryBreakdown {
  category: BenchmarkCategory;
  total: number;
  passed: number;
  failed: number;
  falseNegatives: number;
  falsePositives: number;
  passRatePct: number;
}

/**
 * In-process latency over the whole corpus. Never part of the deterministic
 * baseline: it belongs to the machine that measured it.
 */
export interface BenchmarkMeasurement {
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  sampleCount: number;
  nodeVersion: string;
  platform: string;
  arch: string;
}

export interface BenchmarkSummary {
  runId: string;
  startedAt: string;
  completedAt: string;
  /** sha256 over the fixture ids, names and expected verdicts. */
  corpusDigest: string;
  /** sha256 over every fixture verdict and its rule ids. */
  verdictDigest: string;
  totalFixtures: number;
  passed: number;
  failed: number;
  falseNegatives: number;
  falsePositives: number;
  passRatePct: number;
  categoryBreakdown: BenchmarkCategoryBreakdown[];
  measurement: BenchmarkMeasurement;
  results: BenchmarkFixtureResult[];
}

/** 1-click project onboarding: one folder, four actions. */
export type ProjectActionName = "protect" | "audit" | "scan-staged" | "install-hook";

export type ProjectActionStepStatus = "completed" | "skipped" | "blocked";

export interface ProjectActionStep {
  action: ProjectActionName;
  status: ProjectActionStepStatus;
  detail: string;
}

export interface ProjectActionResult {
  projectName: string;
  projectDir: string;
  steps: ProjectActionStep[];
  overallBlocked: boolean;
}

export interface DiscoveredProject {
  name: string;
  path: string;
  hasPackageJson: boolean;
  hasGitRepo: boolean;
  hookInstalled: boolean;
}

export interface FolderDialogResult {
  selectedPath: string | null;
  cancelled: boolean;
}

export interface AuditStore {
  schemaVersion: "1.0.0";
  createdAt: string;
  updatedAt: string;
  supplyChainScans: SupplyChainScanRecord[];
  secretScans: SecretScanRecord[];
  benchmarkRuns: BenchmarkSummary[];
}

/** Registry metadata the Pass 2 scanner scores. */
export interface RegistryPackageMetadata {
  name: string;
  version: string | null;
  exists: boolean;
  createdAt: string | null;
  weeklyDownloads: number | null;
  maintainerCount: number;
  hasRepository: boolean;
  lifecycleScripts: Record<string, string>;
}

/**
 * Injected registry boundary. Production wires the live npm adapter; tests and
 * `--offline` wire the deterministic mock.
 */
export interface RegistryClient {
  fetchPackageMetadata(packageName: string): Promise<RegistryPackageMetadata>;
}

/** How a project's `pre-commit` hook compares with the current installer. */
export type ProjectHookStatus = "UP_TO_DATE" | "OUTDATED" | "MISSING" | "NO_GIT";

export type ProjectProtectionLevel = "PROTECTED" | "NEEDS_REFRESH" | "UNPROTECTED";

/** Totals from the project's most recent recorded scans. */
export interface ProjectScanSummary {
  totalPackages: number;
  blockedPackages: number;
  highestScore: number;
  secretFindings: number;
}

/** The plain-English answer to "do I need to run Protect My Project again?". */
export interface ProjectRerunAdvice {
  needed: boolean;
  answer: string;
  reasons: string[];
}

export interface ProjectProtectionStatus {
  name: string;
  path: string;
  hasPackageJson: boolean;
  hasGitRepo: boolean;
  hookStatus: ProjectHookStatus;
  hasAgentGuard: boolean;
  lastScanAt: string | null;
  lastScanSummary: ProjectScanSummary | null;
  packageJsonChangedSinceScan: boolean;
  protectionLevel: ProjectProtectionLevel;
  statusHeadline: string;
  rerunAdvice: ProjectRerunAdvice;
}

/** System-wide terminal guard, with each shell surfaced separately. */
export interface SystemTerminalGuardStatus {
  installed: boolean;
  gitBashConfigured: boolean;
  powerShellConfigured: boolean;
  bashProfilePath: string;
  powershellProfiles: { path: string; installed: boolean }[];
}

export interface ProjectsProtectionStatus {
  shellGuard: SystemTerminalGuardStatus;
  projects: ProjectProtectionStatus[];
}
