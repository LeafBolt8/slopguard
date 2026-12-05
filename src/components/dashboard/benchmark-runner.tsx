"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { Badge } from "@/components/dashboard/badge";
import { DataTable } from "@/components/dashboard/data-table";
import type { BenchmarkSummary } from "@/types/slopguard";

interface BenchmarkRunnerProps {
  initialSummary: BenchmarkSummary | null;
}

interface RunResponse {
  summary?: BenchmarkSummary;
  error?: string;
}

type RunStatus = "idle" | "running" | "complete" | "failed";

const RUNNING_LABEL = "Running self-test…";
const IDLE_LABEL = "Run Self-Test";

export function BenchmarkRunner({ initialSummary }: BenchmarkRunnerProps) {
  const router = useRouter();
  const [summary, setSummary] = useState<BenchmarkSummary | null>(initialSummary);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setStatus("running");
    setError(null);

    try {
      const response = await fetch("/api/benchmark/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });

      const payload = (await response.json()) as RunResponse;

      if (!response.ok || payload.summary === undefined) {
        setStatus("failed");
        setError(payload.error ?? `The run failed with HTTP ${response.status}.`);
        return;
      }

      setSummary(payload.summary);
      setStatus("complete");
      router.refresh();
    } catch {
      setStatus("failed");
      setError("The dashboard could not reach the local benchmark API.");
    }
  }, [router]);

  const running = status === "running";

  return (
    <section className="min-w-0 rounded-lg border border-subtle bg-surface">
      <header className="flex min-w-0 flex-col gap-3 border-b border-subtle px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-wide text-primary">Run the self-test</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Attacks the real detectors with 60 offline drills and saves the result.
          </p>
        </div>
        <button
          type="button"
          onClick={run}
          disabled={running}
          aria-busy={running}
          className="shrink-0 rounded-md border border-strong px-3 py-1.5 text-sm text-primary hover:bg-elevated disabled:opacity-60"
        >
          {running ? RUNNING_LABEL : IDLE_LABEL}
        </button>
      </header>

      <div className="min-w-0 px-4 py-4">
        {error !== null ? (
          <p role="alert" className="text-sm leading-relaxed text-block">
            {error}
          </p>
        ) : null}

        {summary === null ? (
          <p className="text-sm leading-relaxed text-secondary">
            No self-test has run yet. Start one and every drill verdict appears here.
          </p>
        ) : (
          <div className="flex min-w-0 flex-col gap-4">
            <dl className="grid min-w-0 grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Caught</dt>
                <dd className="mt-1 font-mono text-xl tabular-nums text-pass">{summary.passed}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Missed</dt>
                <dd className="mt-1 font-mono text-xl tabular-nums text-block">{summary.failed}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">Attacks slipped through</dt>
                <dd className="mt-1 font-mono text-xl tabular-nums text-warn">
                  {summary.falseNegatives}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs uppercase tracking-wider text-muted">False alarms</dt>
                <dd className="mt-1 font-mono text-xl tabular-nums text-warn">
                  {summary.falsePositives}
                </dd>
              </div>
            </dl>

            <DataTable.Root label="Benchmark fixture verdicts">
              <DataTable.Head columns={["Drill", "Category", "Expected", "Actual", "Rules"]} />
              <DataTable.Body>
                {summary.results.map((result) => (
                  <DataTable.Row key={result.fixtureId}>
                    <DataTable.Cell className="max-w-[18rem] break-words">{result.name}</DataTable.Cell>
                    <DataTable.Cell mono className="text-xs text-muted">
                      {result.category}
                    </DataTable.Cell>
                    <DataTable.Cell>
                      <Badge.Verdict verdict={result.expectedVerdict} />
                    </DataTable.Cell>
                    <DataTable.Cell>
                      <Badge.Verdict verdict={result.actualVerdict} />
                    </DataTable.Cell>
                    <DataTable.Cell mono className="text-xs text-muted">
                      {result.detectedRuleIds.join(", ") || "—"}
                    </DataTable.Cell>
                  </DataTable.Row>
                ))}
              </DataTable.Body>
            </DataTable.Root>
          </div>
        )}
      </div>
    </section>
  );
}
