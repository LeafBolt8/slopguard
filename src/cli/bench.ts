#!/usr/bin/env node
/**
 * `npm run bench`.
 *
 * Runs the 60-fixture adversarial suite, proves reproducibility and records a
 * baseline.
 *
 *   --repeat <n>          Run the suite n times (default 2).
 *   --assert-identical    Fail when two runs disagree on the deterministic half.
 *   --write-baseline      Write `benchmarks/baseline.json` and regenerate the
 *                         README numbers between `<!-- bench:start -->` and
 *                         `<!-- bench:end -->`.
 *
 * Exit codes: 0 reproducible, 1 a run disagreed, 2 a runtime error.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

import { safeWriteStderr } from "@/lib/core/terminal-sanitizer";
import {
  buildBenchmarkReport,
  isDeterministicRunIdentical,
  serializeBaseline,
  serializeBenchmarkReport,
  syncReadmeBenchmarkBlock,
  type DeterministicBenchmarkReport,
} from "@/lib/benchmark/report";
import { runBenchmark } from "@/lib/benchmark/runner";
import { BENCHMARK_P95_BUDGET_MS, EXIT_CODES } from "@/lib/constants/security";

const DEFAULT_REPEAT = 2;

const MIN_REPEAT = 2;

const REPORT_PATH = join(process.cwd(), ".slopguard", "benchmark-report.json");

const BASELINE_PATH = join(process.cwd(), "benchmarks", "baseline.json");

const README_PATH = join(process.cwd(), "README.md");

function writeError(message: string): void {
  safeWriteStderr(`slopguard bench: ${message}\n`);
}

function writeJsonFile(path: string, contents: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, contents, "utf8");
}

function parseRepeat(rawRepeat: string): number | null {
  if (!/^\d+$/.test(rawRepeat.trim())) {
    return null;
  }

  const repeat = Number.parseInt(rawRepeat, 10);

  return Number.isSafeInteger(repeat) && repeat >= MIN_REPEAT ? repeat : null;
}

async function main(argv: readonly string[]): Promise<number> {
  const { values } = parseArgs({
    args: [...argv],
    allowPositionals: false,
    strict: true,
    options: {
      repeat: { type: "string" },
      "assert-identical": { type: "boolean" },
      "write-baseline": { type: "boolean" },
    },
  });

  const repeat = parseRepeat(values.repeat ?? String(DEFAULT_REPEAT));

  if (repeat === null) {
    writeError(`--repeat must be an integer >= ${MIN_REPEAT}`);
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const assertIdentical = values["assert-identical"] === true;
  const writeBaseline = values["write-baseline"] === true;

  const reports: DeterministicBenchmarkReport[] = [];
  let latestReport = null as ReturnType<typeof buildBenchmarkReport> | null;

  for (let run = 0; run < repeat; run += 1) {
    const summary = await runBenchmark();
    const report = buildBenchmarkReport(summary);

    latestReport = report;
    reports.push(report.deterministic);

    if (report.measurement.p95Ms > BENCHMARK_P95_BUDGET_MS) {
      writeError(
        `p95 latency ${report.measurement.p95Ms} ms exceeds the ${BENCHMARK_P95_BUDGET_MS} ms budget`,
      );

      return EXIT_CODES.POLICY_VIOLATION;
    }
  }

  const [first] = reports;

  if (first === undefined || latestReport === null) {
    writeError("the suite produced no report");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  if (assertIdentical) {
    const disagreement = reports.find((report) => !isDeterministicRunIdentical(first, report));

    if (disagreement !== undefined) {
      writeError(
        `run mismatch: corpus ${disagreement.corpusDigest} vs ${first.corpusDigest}, verdict ${disagreement.verdictDigest} vs ${first.verdictDigest}`,
      );

      return EXIT_CODES.POLICY_VIOLATION;
    }

    writeError(`${repeat} runs are byte-identical: verdictDigest ${first.verdictDigest.slice(0, 12)}`);
  }

  writeJsonFile(REPORT_PATH, serializeBenchmarkReport(latestReport));

  if (writeBaseline) {
    writeJsonFile(BASELINE_PATH, serializeBaseline(first));

    const readme = readFileSync(README_PATH, "utf8");
    const synced = syncReadmeBenchmarkBlock(readme, first);

    if (!synced.ok) {
      writeError(synced.reason);
      return EXIT_CODES.RUNTIME_ERROR;
    }

    if (typeof synced.updated === "string") {
      writeFileSync(README_PATH, synced.updated, "utf8");
    }
  }

  writeError(
    `${first.passed}/${first.totalFixtures} fixtures matched · pass rate ${first.passRatePct.toFixed(1)}% · p50 ${latestReport.measurement.p50Ms.toFixed(2)} ms · p95 ${latestReport.measurement.p95Ms.toFixed(2)} ms · ${latestReport.measurement.sampleCount} samples`,
  );

  return first.failed === 0 ? EXIT_CODES.PASS : EXIT_CODES.POLICY_VIOLATION;
}

main(process.argv.slice(2))
  .then((exitCode) => {
    process.exitCode = exitCode;
  })
  .catch((error: unknown) => {
    writeError(error instanceof Error ? error.message : "unexpected failure");
    process.exitCode = EXIT_CODES.RUNTIME_ERROR;
  });
