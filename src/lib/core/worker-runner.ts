/**
 * Bounded background work.
 *
 * A parser that can be handed a hostile archive or email must not be able to
 * hang the dashboard. The task runs in a `worker_thread`; when the timer fires,
 * the worker is terminated rather than abandoned, and the caller gets a typed
 * timeout instead of a promise that never settles.
 *
 * Protocol: the worker posts its result with `parentPort.postMessage(value)`.
 * The first message resolves the promise. A thrown error rejects it. An exit
 * before any message is an error, not an empty result.
 */

import { Worker } from "node:worker_threads";

import { RESOURCE_LIMITS } from "@/lib/core/resource-limits";

export class WorkerTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`The background task did not finish within ${timeoutMs} ms and was stopped.`);
    this.name = "WorkerTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export class WorkerExitedError extends Error {
  readonly exitCode: number;

  constructor(exitCode: number) {
    super(`The background task stopped before returning a result (exit code ${exitCode}).`);
    this.name = "WorkerExitedError";
    this.exitCode = exitCode;
  }
}

/**
 * Run a worker and settle within `timeoutMs`.
 *
 * `workerScriptUrlOrCode` is a file URL for a real worker module, or a string of
 * CommonJS source run with `eval: true`. `input` arrives as `workerData`.
 */
export function runBoundedTask<TInput, TOutput>(
  workerScriptUrlOrCode: string | URL,
  input: TInput,
  timeoutMs: number = RESOURCE_LIMITS.WORKER_TIMEOUT_MS,
): Promise<TOutput> {
  return new Promise<TOutput>((resolve, reject) => {
    const worker =
      workerScriptUrlOrCode instanceof URL
        ? new Worker(workerScriptUrlOrCode, { workerData: input })
        : new Worker(workerScriptUrlOrCode, { eval: true, workerData: input });

    let settled = false;

    const settle = (finish: () => void): void => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timer);
      void worker.terminate().catch(() => undefined);
      finish();
    };

    const timer = setTimeout(() => {
      if (settled) {
        return;
      }

      settled = true;
      void worker.terminate().catch(() => undefined);
      reject(new WorkerTimeoutError(timeoutMs));
    }, timeoutMs);

    worker.once("message", (message: unknown) => {
      settle(() => resolve(message as TOutput));
    });

    worker.once("error", (error: Error) => {
      settle(() => reject(error));
    });

    worker.once("exit", (code: number) => {
      if (!settled) {
        settle(() => reject(new WorkerExitedError(code)));
      }
    });
  });
}
