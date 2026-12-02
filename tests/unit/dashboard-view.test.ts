import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  buildBenchmarkView,
  buildPostureView,
  buildSecretFindingRows,
  buildSupplyChainRows,
  formatPercent,
  loadAuditStore,
} from "@/lib/dashboard/audit-view";
import type { AuditStore, BenchmarkSummary, SecretScanRecord, SupplyChainScanRecord } from "@/types/slopguard";

const XSS_IMAGE = '<img src=x onerror=alert(1)>';
const XSS_SCRIPT = '"><script>alert(1)</script>';
const RAW_GITHUB_TOKEN = "ghp_9f8e7d6c5b4a39281706f5e4d3c2b1a0987654";

let workDirectory = "";

function baseStore(): AuditStore {
  return {
    schemaVersion: "1.0.0",
    createdAt: "2026-11-30T00:00:00.000Z",
    updatedAt: "2026-11-30T00:00:00.000Z",
    supplyChainScans: [],
    secretScans: [],
    benchmarkRuns: [],
  };
}

function supplyChainScan(overrides: Partial<SupplyChainScanRecord> = {}): SupplyChainScanRecord {
  return {
    id: "scan-1",
    scannedAt: "2026-11-30T00:00:00.000Z",
    source: "check",
    offline: true,
    packageName: "react",
    version: "19.3.1",
    score: 0,
    severity: "LOW",
    blocked: false,
    signals: [],
    typosquatTarget: null,
    levenshteinDistance: null,
    ...overrides,
  };
}

function secretScan(overrides: Partial<SecretScanRecord> = {}): SecretScanRecord {
  return {
    id: "secret-1",
    scannedAt: "2026-11-30T00:00:00.000Z",
    stagedFileCount: 1,
    blockedFiles: [".env"],
    findings: [
      {
        ruleId: "SG-SEC-003",
        ruleName: "GitHub Tokens",
        file: ".env",
        line: 2,
        preview: "ghp_...7654",
        entropyBits: null,
      },
    ],
    blocked: true,
    ...overrides,
  };
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-dashboard-"));
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("loadAuditStore", () => {
  it("falls back to an empty store when no audit file exists", () => {
    const store = loadAuditStore(workDirectory);

    expect(store.schemaVersion).toBe("1.0.0");
    expect(store.supplyChainScans).toEqual([]);
    expect(store.secretScans).toEqual([]);
    expect(store.benchmarkRuns).toEqual([]);
  });

  it("falls back instead of throwing on a corrupt audit file", () => {
    mkdirSync(join(workDirectory, ".slopguard"), { recursive: true });
    writeFileSync(join(workDirectory, ".slopguard", "audit.json"), "{ truncated", "utf8");

    expect(() => loadAuditStore(workDirectory)).not.toThrow();
    expect(loadAuditStore(workDirectory).supplyChainScans).toEqual([]);
  });
});

describe("buildPostureView", () => {
  it("reports an honest empty posture", () => {
    const view = buildPostureView(baseStore());

    expect(view.blockedPackages).toBe(0);
    expect(view.blockedCommits).toBe(0);
    expect(view.totalRecords).toBe(0);
    expect(view.passRateLabel).toBe("Not run");
    expect(view.hasActivity).toBe(false);
    expect(view.latestSupplyChain).toEqual([]);
  });

  it("counts blocked records and reads the latest benchmark rate", () => {
    const store: AuditStore = {
      ...baseStore(),
      supplyChainScans: [
        supplyChainScan({ id: "a", blocked: true, score: 95, severity: "CRITICAL" }),
        supplyChainScan({ id: "b" }),
      ],
      secretScans: [secretScan()],
      benchmarkRuns: [
        {
          runId: "run-1",
          startedAt: "2026-11-30T00:00:00.000Z",
          completedAt: "2026-11-30T00:00:01.000Z",
          totalFixtures: 20,
          passed: 19,
          failed: 1,
          falseNegatives: 1,
          falsePositives: 0,
          passRatePct: 95,
          corpusDigest: "corpus-digest",
          verdictDigest: "verdict-digest",
          categoryBreakdown: [],
          measurement: {
            p50Ms: 0,
            p95Ms: 0,
            p99Ms: 0,
            maxMs: 0,
            sampleCount: 0,
            nodeVersion: process.version,
            platform: process.platform,
            arch: process.arch,
          },
          results: [],
        },
      ],
    };

    const view = buildPostureView(store);

    expect(view.blockedPackages).toBe(1);
    expect(view.blockedCommits).toBe(1);
    expect(view.totalRecords).toBe(3);
    expect(view.passRateLabel).toBe("95.0%");
    expect(view.hasActivity).toBe(true);
  });
});

describe("buildSupplyChainRows", () => {
  it("keeps untrusted package names verbatim", () => {
    const store: AuditStore = {
      ...baseStore(),
      supplyChainScans: [
        supplyChainScan({ id: "x", packageName: XSS_IMAGE }),
        supplyChainScan({ id: "y", packageName: XSS_SCRIPT }),
      ],
    };

    const rows = buildSupplyChainRows(store);

    expect(rows[0]?.packageName).toBe(XSS_IMAGE);
    expect(rows[1]?.packageName).toBe(XSS_SCRIPT);
  });

  it("projects score, severity, typosquat target and signals", () => {
    const store: AuditStore = {
      ...baseStore(),
      supplyChainScans: [
        supplyChainScan({
          id: "recat",
          packageName: "recat",
          score: 100,
          severity: "CRITICAL",
          blocked: true,
          typosquatTarget: "react",
          levenshteinDistance: 2,
          signals: [
            { code: "TYPOSQUAT_PROXIMITY", weight: 35, detail: "edit distance 2 from react" },
          ],
        }),
      ],
    };

    const [row] = buildSupplyChainRows(store);

    expect(row).toMatchObject({
      packageName: "recat",
      score: 100,
      severity: "CRITICAL",
      blocked: true,
      typosquatTarget: "react",
      levenshteinDistance: 2,
    });
    expect(row?.signals).toHaveLength(1);
  });
});

describe("buildSecretFindingRows", () => {
  it("exposes only the stored redacted preview", () => {
    const store: AuditStore = { ...baseStore(), secretScans: [secretScan()] };
    const rows = buildSecretFindingRows(store);

    expect(rows).toHaveLength(1);
    expect(rows[0]?.preview).toBe("ghp_...7654");
    expect(rows[0]?.ruleId).toBe("SG-SEC-003");
    expect(rows[0]?.ruleName).toBe("GitHub Tokens");
    expect(rows[0]?.line).toBe(2);
    expect(JSON.stringify(rows)).not.toContain(RAW_GITHUB_TOKEN);
  });

  it("builds a stable unique key per finding", () => {
    const store: AuditStore = {
      ...baseStore(),
      secretScans: [
        secretScan({ id: "one" }),
        secretScan({
          id: "two",
          findings: [
            {
              ruleId: "SG-SEC-010",
              ruleName: "High-Entropy Assignments",
              file: ".env",
              line: 4,
              preview: "Zx9Q...3Kd5",
              entropyBits: 4.3,
            },
          ],
        }),
      ],
    };

    const rows = buildSecretFindingRows(store);

    expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
    expect(rows[1]?.entropyBits).toBeCloseTo(4.3, 5);
  });

  it("returns nothing for an empty store", () => {
    expect(buildSecretFindingRows(baseStore())).toEqual([]);
  });
});

describe("buildBenchmarkView", () => {
  it("reports the not-run state without inventing numbers", () => {
    const view = buildBenchmarkView(baseStore());

    expect(view.latest).toBeNull();
    expect(view.runCount).toBe(0);
    expect(view.passRateLabel).toBe("Not run");
    expect(view.fixtureCount).toBe(0);
    expect(view.falseNegatives).toBe(0);
  });

  it("reads the newest run only", () => {
    const newer: BenchmarkSummary = {
      runId: "run-2",
      startedAt: "2026-11-30T01:00:00.000Z",
      completedAt: "2026-11-30T01:00:01.000Z",
      totalFixtures: 20,
      passed: 20,
      failed: 0,
      falseNegatives: 0,
      falsePositives: 0,
      passRatePct: 100,
      corpusDigest: "corpus-digest",
      verdictDigest: "verdict-digest",
      categoryBreakdown: [],
      measurement: {
        p50Ms: 0,
        p95Ms: 0,
        p99Ms: 0,
        maxMs: 0,
        sampleCount: 0,
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
      },
      results: [],
    };
    const older: BenchmarkSummary = { ...newer, runId: "run-1", passRatePct: 50, passed: 10 };

    const view = buildBenchmarkView({ ...baseStore(), benchmarkRuns: [newer, older] });

    expect(view.runCount).toBe(2);
    expect(view.latest?.runId).toBe("run-2");
    expect(view.passRateLabel).toBe("100.0%");
    expect(view.fixtureCount).toBe(20);
  });
});

describe("formatPercent", () => {
  it("always renders one decimal", () => {
    expect(formatPercent(100)).toBe("100.0%");
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(93.75)).toBe("93.8%");
  });
});
