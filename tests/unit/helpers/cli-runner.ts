import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

export const CLI_ENTRY = join(PROJECT_ROOT, "src", "cli", "index.ts");

const TSX_CLI = join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");

const TSCONFIG_PATH = join(PROJECT_ROOT, "tsconfig.json");

export interface CliResult {
  status: number;
  stdout: string;
  stderr: string;
}

/**
 * Run the CLI in a child process from an arbitrary working directory.
 *
 * `TSX_TSCONFIG_PATH` is pinned to this repository so `@/` imports resolve even
 * when the CLI is invoked from a temporary directory used as the repo root.
 */
export function runCli(args: readonly string[], cwd: string): CliResult {
  if (!existsSync(TSX_CLI)) {
    throw new Error(`tsx CLI is missing at ${TSX_CLI}; run npm install first`);
  }

  const result = spawnSync(process.execPath, [TSX_CLI, CLI_ENTRY, ...args], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      TSX_TSCONFIG_PATH: TSCONFIG_PATH,
      NO_COLOR: "1",
      FORCE_COLOR: "0",
    },
  });

  if (result.error !== undefined) {
    throw result.error;
  }

  return {
    status: result.status ?? -1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}
