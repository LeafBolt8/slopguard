/**
 * Staged secret gatekeeper.
 *
 * Git is only ever invoked through `execFileSync` with an argument array and
 * `shell: false` — no string is interpolated into a shell, so a hostile path
 * cannot become a command. Failures surface as `GitGatekeeperError` for the CLI
 * to turn into exit code 2.
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

import { EXIT_CODES, GIT_MAX_BUFFER_BYTES, type ExitCode } from "@/lib/constants/security";
import { appendSecretScan } from "@/lib/store/audit-store";
import type { SecretScanRecord } from "@/types/slopguard";

import { scanStagedDiffContent } from "./diff-parser";

/**
 * `core.quotePath=false` keeps non-ASCII paths literal, and `-z` separates
 * them with NUL — otherwise `café/.env` arrives octal-escaped as
 * `"caf\\303\\251/.env"` and the blocked-filename policy never sees it.
 */
const REPOSITORY_PROBE_ARGS = ["rev-parse", "--is-inside-work-tree"] as const;
const STAGED_FILE_ARGS = [
  "-c",
  "core.quotePath=false",
  "diff",
  "--cached",
  "--name-only",
  "-z",
  "--diff-filter=ACMR",
] as const;
const STAGED_DIFF_ARGS = [
  "-c",
  "core.quotePath=false",
  "diff",
  "--cached",
  "-U0",
  "--no-color",
  "--diff-filter=ACMR",
] as const;

export type GitRunner = (args: readonly string[], cwd: string) => string;

export interface StagedSecretScanOptions {
  repoRoot?: string;
  gitRunner?: GitRunner;
  persist?: boolean;
}

export interface StagedSecretScanOutcome {
  record: SecretScanRecord;
  exitCode: ExitCode;
  truncatedLines: number;
}

export class GitGatekeeperError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitGatekeeperError";
  }
}

/**
 * Argument-array git invocation. `maxBuffer` is raised because a staged
 * dependency lockfile diff can be large; the response is truncated per line
 * later, so memory stays bounded regardless.
 */
function defaultGitRunner(args: readonly string[], cwd: string): string {
  return execFileSync("git", [...args], {
    cwd,
    encoding: "utf8",
    shell: false,
    maxBuffer: GIT_MAX_BUFFER_BYTES,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown failure";
  }

  const stderr = (error as { stderr?: unknown }).stderr;

  if (typeof stderr === "string" && stderr.trim().length > 0) {
    return stderr.trim().split("\n")[0] ?? error.message;
  }

  return error.message;
}

/**
 * Fail early and honestly outside a repository. Without this probe `git diff`
 * falls into `--no-index` mode and rejects `--cached` with a usage dump, which
 * reads like a SlopGuard bug rather than a wrong working directory.
 */
function assertWorkTree(gitRunner: GitRunner, repoRoot: string): void {
  let insideWorkTree: string;

  try {
    insideWorkTree = gitRunner(REPOSITORY_PROBE_ARGS, repoRoot).trim();
  } catch (error) {
    throw new GitGatekeeperError(
      `git could not open a repository at ${repoRoot}: ${describeError(error)}`,
    );
  }

  if (insideWorkTree !== "true") {
    throw new GitGatekeeperError(`${repoRoot} is not inside a git work tree`);
  }
}

/** `--name-only -z` is NUL-separated; tolerate a newline too for stubs. */
function splitLines(output: string): string[] {
  return output
    .split("\0")
    .flatMap((entry) => entry.split(/\r?\n/))
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

/** Scan the index, persist a `SecretScanRecord`, and report the exit code. */
export function runStagedSecretScan(options: StagedSecretScanOptions = {}): StagedSecretScanOutcome {
  const repoRoot = resolve(options.repoRoot ?? process.cwd());
  const gitRunner = options.gitRunner ?? defaultGitRunner;
  const persist = options.persist !== false;

  if (!existsSync(repoRoot) || !statSync(repoRoot).isDirectory()) {
    throw new GitGatekeeperError(`the repository root ${repoRoot} is not a directory`);
  }

  assertWorkTree(gitRunner, repoRoot);

  let stagedFiles: string[];
  let diffText: string;

  try {
    stagedFiles = splitLines(gitRunner(STAGED_FILE_ARGS, repoRoot));
    diffText = gitRunner(STAGED_DIFF_ARGS, repoRoot);
  } catch (error) {
    throw new GitGatekeeperError(`git could not read the index: ${describeError(error)}`);
  }

  const content = scanStagedDiffContent(diffText, stagedFiles);
  const blocked = content.blockedFiles.length > 0 || content.findings.length > 0;

  const record: SecretScanRecord = {
    id: randomUUID(),
    scannedAt: new Date().toISOString(),
    stagedFileCount: stagedFiles.length,
    blockedFiles: content.blockedFiles,
    findings: content.findings,
    blocked,
  };

  if (persist) {
    appendSecretScan(record, repoRoot);
  }

  return {
    record,
    exitCode: blocked ? EXIT_CODES.POLICY_VIOLATION : EXIT_CODES.PASS,
    truncatedLines: content.truncatedLines,
  };
}
