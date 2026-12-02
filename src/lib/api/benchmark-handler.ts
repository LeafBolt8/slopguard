/**
 * `POST /api/benchmark/run` handler.
 *
 * Kept out of the route file so the whole decision table — method, origin, body
 * shape, filesystem refusal, persistence — is unit-testable without a Next
 * runtime. The route is a thin NextResponse wrapper.
 */

import { appendBenchmarkRun } from "@/lib/store/audit-store";
import { runBenchmark } from "@/lib/benchmark/runner";
import type { BenchmarkSummary } from "@/types/slopguard";

import { isLoopbackRequest } from "./loopback";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_FORBIDDEN = 403;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_INTERNAL_ERROR = 500;

const MAX_BODY_DEPTH = 5;

/**
 * The runner reads a fixed corpus; it never accepts a filesystem path, a
 * manifest or a fixture directory from a client. Any such key is a refusal.
 */
const PATH_LIKE_KEYS = [
  "path",
  "paths",
  "file",
  "files",
  "dir",
  "dirs",
  "directory",
  "root",
  "reporoot",
  "cwd",
  "manifest",
  "manifestpath",
  "fixture",
  "fixtures",
  "fixturepath",
  "report",
  "reportpath",
] as const;

export interface BenchmarkRunResult {
  status: number;
  body: Record<string, unknown>;
}

export interface BenchmarkRunOptions {
  repoRoot?: string;
  /** Injected runner, so the handler can be tested without the real corpus. */
  run?: () => Promise<BenchmarkSummary>;
}

export function containsPathLikeKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_BODY_DEPTH) {
    return true;
  }

  if (Array.isArray(value)) {
    return value.some((entry) => containsPathLikeKey(entry, depth + 1));
  }

  if (typeof value !== "object" || value === null) {
    return false;
  }

  for (const [key, entry] of Object.entries(value)) {
    if ((PATH_LIKE_KEYS as readonly string[]).includes(key.toLowerCase())) {
      return true;
    }

    if (containsPathLikeKey(entry, depth + 1)) {
      return true;
    }
  }

  return false;
}

function refused(status: number, error: string): BenchmarkRunResult {
  return { status, body: { error } };
}

export async function handleBenchmarkRun(
  request: Request,
  options: BenchmarkRunOptions = {},
): Promise<BenchmarkRunResult> {
  if (request.method !== "POST") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only POST is supported");
  }

  if (!isLoopbackRequest(request)) {
    return refused(HTTP_FORBIDDEN, "the benchmark API is loopback-only");
  }

  const rawBody = await request.text();
  let payload: unknown = {};

  if (rawBody.trim().length > 0) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return refused(HTTP_BAD_REQUEST, "the request body must be valid JSON");
    }
  }

  if (containsPathLikeKey(payload)) {
    return refused(
      HTTP_BAD_REQUEST,
      "the benchmark runs a fixed corpus and accepts no filesystem path",
    );
  }

  try {
    const summary = options.run === undefined ? await runBenchmark() : await options.run();

    appendBenchmarkRun(summary, options.repoRoot);

    return { status: HTTP_OK, body: { summary } };
  } catch (error) {
    return refused(
      HTTP_INTERNAL_ERROR,
      error instanceof Error ? error.message : "the benchmark run failed",
    );
  }
}
