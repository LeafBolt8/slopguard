import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildBenchmarkReport,
  serializeBenchmarkReport,
  type DeterministicBenchmarkReport,
} from "@/lib/benchmark/report";
import { containsSecretFragment, SECRET_SAMPLES } from "@/lib/benchmark/fixtures";
import { runBenchmark } from "@/lib/benchmark/runner";
import { BENCHMARK_P95_BUDGET_MS } from "@/lib/constants/security";
import { appendSecretScan } from "@/lib/store/audit-store";

const BASELINE_PATH = join(process.cwd(), "benchmarks", "baseline.json");
const README_PATH = join(process.cwd(), "README.md");
const REPORT_PATH = join(process.cwd(), ".slopguard", "benchmark-report.json");

const CATEGORIES = [
  "supply-chain",
  "typosquat",
  "lifecycle",
  "secrets",
  "path",
  "entropy",
] as const;

function readBaseline(): DeterministicBenchmarkReport {
  return JSON.parse(readFileSync(BASELINE_PATH, "utf8")) as DeterministicBenchmarkReport;
}

function assertNoSecretLeak(serialized: string, source: string): void {
  for (const sample of SECRET_SAMPLES) {
    expect(serialized.includes(sample), `${source} carries a raw secret`).toBe(false);
    expect(
      containsSecretFragment(serialized, sample),
      `${source} carries a 9-character run of a secret`,
    ).toBe(false);
  }
}

describe("60-fixture adversarial benchmark", () => {
  it("matches all 60 fixtures with no false negative or false positive", async () => {
    const summary = await runBenchmark();

    expect(summary.totalFixtures).toBe(60);
    expect(summary.failed).toBe(0);
    expect(summary.falseNegatives).toBe(0);
    expect(summary.falsePositives).toBe(0);
    expect(summary.passed).toBe(60);
    expect(summary.passRatePct).toBe(100);
    expect(summary.measurement.sampleCount).toBe(600);
    expect(summary.measurement.p95Ms).toBeLessThan(BENCHMARK_P95_BUDGET_MS);

    for (const category of CATEGORIES) {
      const breakdown = summary.categoryBreakdown.find((entry) => entry.category === category);

      expect(breakdown?.total, category).toBe(10);
      expect(breakdown?.passed, category).toBe(10);
      expect(breakdown?.falseNegatives, category).toBe(0);
    }
  });

  it("produces the same corpus and verdict digests on two runs", async () => {
    const first = await runBenchmark({ measure: false });
    const second = await runBenchmark({ measure: false });

    expect(second.corpusDigest).toBe(first.corpusDigest);
    expect(second.verdictDigest).toBe(first.verdictDigest);
    expect(second.results.map((result) => result.matched)).toEqual(
      first.results.map((result) => result.matched),
    );
  });

  it("never serializes raw secret material into the report", async () => {
    const report = buildBenchmarkReport(await runBenchmark({ measure: false }));
    const serialized = serializeBenchmarkReport(report);

    expect(report.deterministic.totalFixtures).toBe(60);
    assertNoSecretLeak(serialized, "benchmark report");
    assertNoSecretLeak(JSON.stringify(report.deterministic), "deterministic report");

    if (existsSync(REPORT_PATH)) {
      assertNoSecretLeak(readFileSync(REPORT_PATH, "utf8"), ".slopguard/benchmark-report.json");
    }
  });

  it("persists only redacted findings in .slopguard/audit.json", () => {
    const root = mkdtempSync(join(tmpdir(), "slopguard-sec-audit-"));

    try {
      const raw = SECRET_SAMPLES[0] ?? "";

      appendSecretScan(
        {
          id: "security-suite",
          scannedAt: "2026-11-30T00:00:00.000Z",
          stagedFileCount: 1,
          blockedFiles: [".env"],
          findings: [
            {
              ruleId: "SG-SEC-003",
              ruleName: "GitHub Tokens",
              file: ".env",
              line: 1,
              preview: "ghp_...7654",
              entropyBits: null,
            },
          ],
          blocked: true,
        },
        root,
      );

      const serialized = readFileSync(join(root, ".slopguard", "audit.json"), "utf8");

      assertNoSecretLeak(serialized, ".slopguard/audit.json");
      expect(serialized.includes(raw)).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("keeps the README numbers in sync with benchmarks/baseline.json", () => {
    const baseline = readBaseline();
    const readme = readFileSync(README_PATH, "utf8");

    expect(baseline.passed).toBe(60);
    expect(baseline.totalFixtures).toBe(60);
    expect(baseline.falseNegatives).toBe(0);
    expect(baseline.passRatePct).toBe(100);

    expect(readme).toContain(`**${baseline.passed}/${baseline.totalFixtures}**`);
    expect(readme).toContain(baseline.corpusDigest.slice(0, 12));
    expect(readme).toContain(baseline.verdictDigest.slice(0, 12));

    for (const entry of baseline.categoryBreakdown) {
      expect(readme, entry.category).toContain(
        `| ${entry.category} | ${entry.total} | ${entry.passed} | ${entry.falseNegatives} | ${entry.passRatePct.toFixed(1)}% |`,
      );
    }
  });
});
