import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { containsPathLikeKey, handleBenchmarkRun } from "@/lib/api/benchmark-handler";
import { isLoopbackRequest } from "@/lib/api/loopback";
import { runBenchmark } from "@/lib/benchmark/runner";
import { readAuditStore } from "@/lib/store/audit-store";
import type { BenchmarkSummary } from "@/types/slopguard";

const ENDPOINT = "http://127.0.0.1:3005/api/benchmark/run";
const LOCAL_ORIGIN = "http://127.0.0.1:3005";

let workDirectory = "";

function postRequest(
  options: { origin?: string; body?: string; method?: string; contentType?: string | null } = {},
): Request {
  const headers: Record<string, string> = { host: "127.0.0.1:3005" };

  if (options.origin !== undefined) {
    headers["origin"] = options.origin;
  }

  const method = options.method ?? "POST";
  const init: RequestInit = { method, headers };

  if (method !== "GET" && method !== "HEAD") {
    const contentType = options.contentType === undefined ? "application/json" : options.contentType;

    if (contentType !== null) {
      headers["content-type"] = contentType;
    }

    init.body = options.body ?? "{}";
  }

  return new Request(ENDPOINT, init);
}

function fakeSummary(): BenchmarkSummary {
  return {
    runId: "injected-run",
    startedAt: "2026-11-30T00:00:00.000Z",
    completedAt: "2026-11-30T00:00:01.000Z",
    corpusDigest: "corpus-digest",
    verdictDigest: "verdict-digest",
    totalFixtures: 60,
    passed: 60,
    failed: 0,
    falseNegatives: 0,
    falsePositives: 0,
    passRatePct: 100,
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
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-benchmark-api-"));
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("isLoopbackRequest", () => {
  it("accepts a loopback host with and without an origin", () => {
    expect(isLoopbackRequest(postRequest())).toBe(true);
    expect(isLoopbackRequest(postRequest({ origin: LOCAL_ORIGIN }))).toBe(true);
  });

  it("accepts the localhost and IPv6 loopback spellings", () => {
    const localhost = new Request("http://localhost:3005/api/audit", { headers: { host: "localhost:3005" } });
    const ipv6 = new Request("http://[::1]:3005/api/audit", { headers: { host: "[::1]:3005" } });

    expect(isLoopbackRequest(localhost)).toBe(true);
    expect(isLoopbackRequest(ipv6)).toBe(true);
  });

  it("refuses a foreign host or a foreign origin", () => {
    const foreignHost = new Request("http://evil.example/api/audit", {
      headers: { host: "evil.example" },
    });

    expect(isLoopbackRequest(foreignHost)).toBe(false);
    expect(isLoopbackRequest(postRequest({ origin: "https://evil.example" }))).toBe(false);
  });

  it("refuses the opaque origin null even from a loopback host", () => {
    expect(isLoopbackRequest(postRequest({ origin: "null" }))).toBe(false);
    expect(isLoopbackRequest(postRequest({ origin: "NULL" }))).toBe(false);
    expect(isLoopbackRequest(postRequest({ origin: "" }))).toBe(false);
  });
});

describe("containsPathLikeKey", () => {
  it("detects path keys at any depth", () => {
    expect(containsPathLikeKey({ manifest: "./package.json" })).toBe(true);
    expect(containsPathLikeKey({ nested: { repoRoot: "/tmp/x" } })).toBe(true);
    expect(containsPathLikeKey([{ fixturePath: "x" }])).toBe(true);
    expect(containsPathLikeKey({ options: { PATH: "/etc" } })).toBe(true);
  });

  it("allows an empty or content-free body", () => {
    expect(containsPathLikeKey({})).toBe(false);
    expect(containsPathLikeKey({ note: "run it" })).toBe(false);
    expect(containsPathLikeKey("text")).toBe(false);
  });
});

describe("handleBenchmarkRun", () => {
  it("rejects a non-POST method", async () => {
    const result = await handleBenchmarkRun(postRequest({ method: "GET" }));

    expect(result.status).toBe(405);
  });

  it("rejects a foreign origin without running anything", async () => {
    let ran = false;

    const result = await handleBenchmarkRun(postRequest({ origin: "https://evil.example" }), {
      repoRoot: workDirectory,
      run: async () => {
        ran = true;
        return fakeSummary();
      },
    });

    expect(result.status).toBe(403);
    expect(ran).toBe(false);
  });

  it("rejects malformed JSON", async () => {
    const result = await handleBenchmarkRun(postRequest({ body: "{ not json" }), {
      repoRoot: workDirectory,
    });

    expect(result.status).toBe(400);
  });

  it("rejects any client-supplied filesystem path", async () => {
    const result = await handleBenchmarkRun(
      postRequest({ body: JSON.stringify({ manifest: "../../etc/passwd" }) }),
      { repoRoot: workDirectory },
    );

    expect(result.status).toBe(400);
    expect(String(result.body["error"])).toContain("filesystem path");
    expect(readAuditStore(workDirectory).benchmarkRuns).toEqual([]);
  });

  it("requires application/json when a body is sent", async () => {
    const result = await handleBenchmarkRun(postRequest({ contentType: "text/plain" }), {
      repoRoot: workDirectory,
    });
    const missing = await handleBenchmarkRun(postRequest({ contentType: null }), {
      repoRoot: workDirectory,
    });

    expect(result.status).toBe(415);
    expect(missing.status).toBe(415);
    expect(readAuditStore(workDirectory).benchmarkRuns).toEqual([]);
  });

  it("refuses a non-empty body key that is not a path", async () => {
    const result = await handleBenchmarkRun(
      postRequest({ body: JSON.stringify({ note: "run it" }) }),
      { repoRoot: workDirectory },
    );

    expect(result.status).toBe(400);
    expect(String(result.body["error"])).toContain("no request body keys");
  });

  it("returns 409 when a run is already in flight", async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolveGate) => {
      release = resolveGate;
    });

    const first = handleBenchmarkRun(postRequest(), {
      repoRoot: workDirectory,
      run: async () => {
        await gate;
        return fakeSummary();
      },
    });

    await new Promise((resolveTick) => setImmediate(resolveTick));

    const second = await handleBenchmarkRun(postRequest(), { repoRoot: workDirectory });

    expect(second.status).toBe(409);

    release();

    expect((await first).status).toBe(200);
    expect(readAuditStore(workDirectory).benchmarkRuns).toHaveLength(1);
  });

  it("runs the corpus, returns the summary and persists it", async () => {
    const result = await handleBenchmarkRun(postRequest({ origin: LOCAL_ORIGIN }), {
      repoRoot: workDirectory,
    });

    expect(result.status).toBe(200);

    const summary = result.body["summary"] as BenchmarkSummary;

    expect(summary.totalFixtures).toBe(60);
    expect(summary.passed).toBe(summary.totalFixtures);
    expect(summary.falseNegatives).toBe(0);
    expect(summary.corpusDigest).toHaveLength(64);
    expect(summary.verdictDigest).toHaveLength(64);
    expect(summary.categoryBreakdown).toHaveLength(6);
    expect(summary.measurement.p95Ms).toBeLessThan(150);

    const store = readAuditStore(workDirectory);

    expect(store.benchmarkRuns).toHaveLength(1);
    expect(store.benchmarkRuns[0]?.runId).toBe(summary.runId);
  });

  it("maps a runner failure to 500 without persisting", async () => {
    const result = await handleBenchmarkRun(postRequest(), {
      repoRoot: workDirectory,
      run: async () => {
        throw new Error("corpus exploded");
      },
    });

    expect(result.status).toBe(500);
    expect(result.body["error"]).toBe("corpus exploded");
    expect(readAuditStore(workDirectory).benchmarkRuns).toEqual([]);
  });
});

describe("runBenchmark", () => {
  it("matches every expectation across all six categories", async () => {
    const summary = await runBenchmark();

    expect(summary.totalFixtures).toBe(60);
    expect(summary.failed).toBe(0);
    expect(summary.falseNegatives).toBe(0);
    expect(summary.falsePositives).toBe(0);
    expect(summary.passRatePct).toBe(100);

    const categories = new Set(summary.results.map((result) => result.category));

    expect([...categories].sort()).toEqual([
      "entropy",
      "lifecycle",
      "path",
      "secrets",
      "supply-chain",
      "typosquat",
    ]);
  });

  it("produces identical verdicts on two consecutive runs", async () => {
    const first = await runBenchmark();
    const second = await runBenchmark();

    const verdicts = (summary: BenchmarkSummary) =>
      summary.results.map((result) => `${result.fixtureId}:${result.actualVerdict}`);

    expect(verdicts(second)).toEqual(verdicts(first));
  });

  it("detects a fixture-specific rule id", async () => {
    const summary = await runBenchmark();
    const github = summary.results.find((result) => result.fixtureId === "SEC-03");

    expect(github?.detectedRuleIds).toContain("SG-SEC-003");
  });
});
