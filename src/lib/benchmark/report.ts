/**
 * Benchmark report.
 *
 * The report is split in two so reproducibility is provable rather than
 * asserted:
 *
 *   - `deterministic` holds only corpus- and verdict-derived data, sorted by
 *     fixture id. It contains no timestamps, run ids, durations or host paths,
 *     so `benchmarks/baseline.json` can be committed and diffed.
 *   - `measurement` holds the latency percentiles and the machine identity.
 *
 * `--assert-identical` compares the two deterministic halves byte for byte.
 */

import type {
  BenchmarkCategoryBreakdown,
  BenchmarkFixtureResult,
  BenchmarkMeasurement,
  BenchmarkSummary,
} from "@/types/slopguard";

import { MAX_MANIFEST_BYTES } from "@/lib/constants/security";

export const BENCHMARK_REPORT_SCHEMA_VERSION = "1.0.0";

export interface DeterministicBenchmarkReport {
  reportSchemaVersion: "1.0.0";
  corpusDigest: string;
  verdictDigest: string;
  totalFixtures: number;
  passed: number;
  failed: number;
  falseNegatives: number;
  falsePositives: number;
  passRatePct: number;
  categoryBreakdown: BenchmarkCategoryBreakdown[];
  results: {
    fixtureId: string;
    name: string;
    category: BenchmarkFixtureResult["category"];
    expectedVerdict: BenchmarkFixtureResult["expectedVerdict"];
    actualVerdict: BenchmarkFixtureResult["actualVerdict"];
    matched: boolean;
    detectedRuleIds: string[];
  }[];
}

export interface BenchmarkReport {
  reportSchemaVersion: "1.0.0";
  deterministic: DeterministicBenchmarkReport;
  measurement: BenchmarkMeasurement;
}

/** Sorted by fixture id; no ids, timestamps or durations from the host. */
export function buildDeterministicReport(summary: BenchmarkSummary): DeterministicBenchmarkReport {
  return {
    reportSchemaVersion: BENCHMARK_REPORT_SCHEMA_VERSION,
    corpusDigest: summary.corpusDigest,
    verdictDigest: summary.verdictDigest,
    totalFixtures: summary.totalFixtures,
    passed: summary.passed,
    failed: summary.failed,
    falseNegatives: summary.falseNegatives,
    falsePositives: summary.falsePositives,
    passRatePct: summary.passRatePct,
    categoryBreakdown: summary.categoryBreakdown,
    results: [...summary.results]
      .sort((left, right) => left.fixtureId.localeCompare(right.fixtureId))
      .map((result) => ({
        fixtureId: result.fixtureId,
        name: result.name,
        category: result.category,
        expectedVerdict: result.expectedVerdict,
        actualVerdict: result.actualVerdict,
        matched: result.matched,
        detectedRuleIds: [...result.detectedRuleIds].sort(),
      })),
  };
}

export function buildBenchmarkReport(summary: BenchmarkSummary): BenchmarkReport {
  return {
    reportSchemaVersion: BENCHMARK_REPORT_SCHEMA_VERSION,
    deterministic: buildDeterministicReport(summary),
    measurement: summary.measurement,
  };
}

export function serializeBenchmarkReport(report: BenchmarkReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

export function serializeBaseline(report: DeterministicBenchmarkReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/** True when two runs agree on every fixture verdict and rule id. */
export function isDeterministicRunIdentical(
  first: DeterministicBenchmarkReport,
  second: DeterministicBenchmarkReport,
): boolean {
  return (
    first.corpusDigest === second.corpusDigest &&
    first.verdictDigest === second.verdictDigest &&
    first.passed === second.passed &&
    first.totalFixtures === second.totalFixtures
  );
}

const README_BENCH_START = "<!-- bench:start -->";
const README_BENCH_END = "<!-- bench:end -->";

function readmeBlock(report: DeterministicBenchmarkReport): string {
  const rows = report.categoryBreakdown.map(
    (entry) =>
      `| ${entry.category} | ${entry.total} | ${entry.passed} | ${entry.falseNegatives} | ${entry.passRatePct.toFixed(1)}% |`,
  );

  return [
    README_BENCH_START,
    "",
    "| Category | Fixtures | Passed | False negatives | Pass rate |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    `Corpus digest: \`${report.corpusDigest.slice(0, 12)}\` · verdict digest: \`${report.verdictDigest.slice(0, 12)}\` · **${report.passed}/${report.totalFixtures}** fixtures matched.`,
    "",
    "```text",
    "npm run bench -- --write-baseline",
    "```",
    "",
    README_BENCH_END,
  ].join("\n");
}

export type ReadmeSyncResult =
  | { ok: true; updated: boolean | string }
  | { ok: false; reason: string };

/**
 * Replace the text between `<!-- bench:start -->` and `<!-- bench:end -->` with
 * the numbers from the report. This is the only writer of that block, so the
 * README can never drift from `benchmarks/baseline.json`.
 */
export function syncReadmeBenchmarkBlock(
  readmeText: string,
  report: DeterministicBenchmarkReport,
  maxBytes = MAX_MANIFEST_BYTES,
): ReadmeSyncResult {
  if (readmeText.length > maxBytes) {
    return { ok: false, reason: `README.md exceeds ${maxBytes} bytes` };
  }

  const start = readmeText.indexOf(README_BENCH_START);
  const end = readmeText.indexOf(README_BENCH_END);

  if (start === -1 || end === -1 || end < start) {
    return {
      ok: false,
      reason: "README.md is missing the <!-- bench:start --> / <!-- bench:end --> markers",
    };
  }

  const before = readmeText.slice(0, start);
  const after = readmeText.slice(end + README_BENCH_END.length);
  const updated = `${before}${readmeBlock(report)}${after}`;

  return { ok: true, updated: updated === readmeText ? false : updated };
}

export { README_BENCH_START, README_BENCH_END };
