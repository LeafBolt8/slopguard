/**
 * Deterministic adversarial benchmark.
 *
 * Verdicts and rule ids are decided entirely by the fixtures, so two runs over
 * the same corpus produce the same `verdictDigest`. Latency is measured
 * separately and kept out of the deterministic report (see `report.ts`).
 */

import { createHash } from "node:crypto";

import {
  BENCHMARK_MEASURE_ITERATIONS,
  BENCHMARK_WARMUP_PASSES,
} from "@/lib/constants/security";
import type {
  BenchmarkCategory,
  BenchmarkCategoryBreakdown,
  BenchmarkFixtureResult,
  BenchmarkMeasurement,
  BenchmarkSummary,
} from "@/types/slopguard";

import { buildBenchmarkFixtures, computeCorpusDigest, type BenchmarkFixture } from "./fixtures";

export interface BenchmarkOptions {
  /** Inject a different corpus (tests use small suites). */
  fixtures?: readonly BenchmarkFixture[];
  /** Skip the latency measurement for a verdict-only run. */
  measure?: boolean;
}

const PERCENTILE_P50 = 50;
const PERCENTILE_P95 = 95;
const PERCENTILE_P99 = 99;
const DURATION_DECIMALS = 100;

function roundDuration(value: number): number {
  return Math.round(value * DURATION_DECIMALS) / DURATION_DECIMALS;
}

/** Nearest-rank percentile over an already sorted ascending array. */
function nearestRank(sorted: readonly number[], percentile: number): number {
  if (sorted.length === 0) {
    return 0;
  }

  const rank = Math.ceil((percentile / 100) * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));

  return sorted[index] ?? 0;
}

function emptyMeasurement(): BenchmarkMeasurement {
  return {
    p50Ms: 0,
    p95Ms: 0,
    p99Ms: 0,
    maxMs: 0,
    sampleCount: 0,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
  };
}

/**
 * Measure one detection per fixture, after a discarded warm-up pass, over
 * `BENCHMARK_MEASURE_ITERATIONS` passes. `sampleCount` is exactly the number
 * of measured detector calls.
 */
async function measureFixtures(
  fixtures: readonly BenchmarkFixture[],
): Promise<BenchmarkMeasurement> {
  const samples: number[] = [];

  for (let pass = 0; pass < BENCHMARK_WARMUP_PASSES + BENCHMARK_MEASURE_ITERATIONS; pass += 1) {
    for (const entry of fixtures) {
      const started = performance.now();
      await entry.detect();
      const elapsed = performance.now() - started;

      if (pass >= BENCHMARK_WARMUP_PASSES) {
        samples.push(elapsed);
      }
    }
  }

  samples.sort((left, right) => left - right);

  return {
    p50Ms: roundDuration(nearestRank(samples, PERCENTILE_P50)),
    p95Ms: roundDuration(nearestRank(samples, PERCENTILE_P95)),
    p99Ms: roundDuration(nearestRank(samples, PERCENTILE_P99)),
    maxMs: roundDuration(samples[samples.length - 1] ?? 0),
    sampleCount: samples.length,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
  };
}

/** sha256 over every fixture verdict and its rule ids, in id order. */
export function computeVerdictDigest(results: readonly BenchmarkFixtureResult[]): string {
  const canonical = [...results]
    .sort((left, right) => left.fixtureId.localeCompare(right.fixtureId))
    .map((result) => [
      result.fixtureId,
      result.actualVerdict,
      [...result.detectedRuleIds].sort(),
    ]);

  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function sortRuleIds(ruleIds: readonly string[]): string[] {
  return [...new Set(ruleIds)].sort();
}

function sameRuleIds(expected: readonly string[], detected: readonly string[]): boolean {
  return expected.length === detected.length && expected.every((id, index) => id === detected[index]);
}

const CATEGORY_ORDER: readonly BenchmarkCategory[] = [
  "supply-chain",
  "typosquat",
  "lifecycle",
  "secrets",
  "path",
  "entropy",
];

function buildCategoryBreakdown(
  results: readonly BenchmarkFixtureResult[],
): BenchmarkCategoryBreakdown[] {
  return CATEGORY_ORDER.map((category) => {
    const inCategory = results.filter((result) => result.category === category);
    const passed = inCategory.filter((result) => result.matched).length;
    const total = inCategory.length;

    return {
      category,
      total,
      passed,
      failed: total - passed,
      falseNegatives: inCategory.filter(
        (result) => result.expectedVerdict === "BLOCK" && result.actualVerdict === "PASS",
      ).length,
      falsePositives: inCategory.filter(
        (result) => result.expectedVerdict === "PASS" && result.actualVerdict === "BLOCK",
      ).length,
      passRatePct: total === 0 ? 0 : Math.round((passed / total) * 1_000) / 10,
    };
  });
}

/** Run the corpus and return a persistable summary. */
export async function runBenchmark(options: BenchmarkOptions = {}): Promise<BenchmarkSummary> {
  const fixtures = options.fixtures ?? buildBenchmarkFixtures();
  const startedAt = new Date();
  const results: BenchmarkFixtureResult[] = [];

  for (const entry of fixtures) {
    const detection = await entry.detect();
    const expectedRuleIds = sortRuleIds(entry.expectedRuleIds);
    const detectedRuleIds = sortRuleIds(detection.ruleIds);

    results.push({
      fixtureId: entry.id,
      name: entry.name,
      category: entry.category,
      expectedVerdict: entry.expectedVerdict,
      actualVerdict: detection.verdict,
      matched:
        detection.verdict === entry.expectedVerdict &&
        sameRuleIds(expectedRuleIds, detectedRuleIds),
      expectedRuleIds,
      detectedRuleIds,
    });
  }

  const completedAt = new Date();
  const totalFixtures = results.length;
  const passed = results.filter((result) => result.matched).length;

  return {
    runId: `${computeCorpusDigest(fixtures).slice(0, 12)}`,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    corpusDigest: computeCorpusDigest(fixtures),
    verdictDigest: computeVerdictDigest(results),
    totalFixtures,
    passed,
    failed: totalFixtures - passed,
    falseNegatives: results.filter(
      (result) => result.expectedVerdict === "BLOCK" && result.actualVerdict === "PASS",
    ).length,
    falsePositives: results.filter(
      (result) => result.expectedVerdict === "PASS" && result.actualVerdict === "BLOCK",
    ).length,
    passRatePct: totalFixtures === 0 ? 0 : Math.round((passed / totalFixtures) * 1_000) / 10,
    categoryBreakdown: buildCategoryBreakdown(results),
    measurement: options.measure === false ? emptyMeasurement() : await measureFixtures(fixtures),
    results,
  };
}
