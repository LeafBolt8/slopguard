/**
 * Staged unified-diff parsing.
 *
 * The parser walks `git diff --cached -U0` output, tracks the target file from
 * `+++ b/<path>` and the new-file line number from each `@@ -a,b +c,d @@`
 * header, and inspects only added (`+`) lines. Every line is truncated to
 * `ENTROPY_CONFIG.MAX_SCAN_LINE_LENGTH` before any rule or entropy work, which
 * bounds the whole scan no matter how large a single line is.
 */

import { ENTROPY_CONFIG } from "@/lib/constants/security";
import type { SecretFinding } from "@/types/slopguard";

import { evaluateSecretRules } from "./rules";
import { evaluateStagedFilePath } from "./staged-file-policy";

export interface StagedDiffScanResult {
  blockedFiles: string[];
  findings: SecretFinding[];
  truncatedLines: number;
}

const HUNK_HEADER_PATTERN = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

const DIFF_PATH_PREFIX = "b/";

const DEV_NULL = "/dev/null";

const MAX_LINE_LENGTH = ENTROPY_CONFIG.MAX_SCAN_LINE_LENGTH;

/** `+++ b/src/.env` / `+++ "b/src/with space.txt"` -> `src/.env`. */
function parseTargetPath(rawPath: string): string | null {
  let value = rawPath.split("\t")[0]?.trim() ?? "";

  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    value = value.slice(1, -1);
  }

  if (value === DEV_NULL || value.length === 0) {
    return null;
  }

  return value.startsWith(DIFF_PATH_PREFIX) ? value.slice(DIFF_PATH_PREFIX.length) : value;
}

function collectBlockedFiles(stagedFiles: readonly string[]): string[] {
  const blocked: string[] = [];
  const seen = new Set<string>();

  for (const file of stagedFiles) {
    if (seen.has(file)) {
      continue;
    }

    if (evaluateStagedFilePath(file).blocked) {
      blocked.push(file);
      seen.add(file);
    }
  }

  return blocked;
}

/**
 * Scan a staged diff.
 *
 * `blockedFiles` is content-independent: a blocked filename is reported even if
 * the diff carries no added lines at all.
 */
export function scanStagedDiffContent(
  diffText: string,
  stagedFiles: readonly string[],
): StagedDiffScanResult {
  const findings: SecretFinding[] = [];
  const blockedFiles = collectBlockedFiles(stagedFiles);

  let currentFile: string | null = null;
  let currentLine = 0;
  let truncatedLines = 0;

  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith("+++ ")) {
      currentFile = parseTargetPath(rawLine.slice(4));
      currentLine = 0;
      continue;
    }

    if (rawLine.startsWith("--- ")) {
      continue;
    }

    const hunk = HUNK_HEADER_PATTERN.exec(rawLine);

    if (hunk !== null) {
      currentLine = Number.parseInt(hunk[1] ?? "0", 10);
      continue;
    }

    if (rawLine.startsWith("+")) {
      if (currentFile === null) {
        currentLine += 1;
        continue;
      }

      const added = rawLine.slice(1);
      let scanned = added;

      if (added.length > MAX_LINE_LENGTH) {
        scanned = added.slice(0, MAX_LINE_LENGTH);
        truncatedLines += 1;
      }

      for (const match of evaluateSecretRules(scanned)) {
        findings.push({
          ruleId: match.ruleId,
          ruleName: match.ruleName,
          file: currentFile,
          line: currentLine,
          preview: match.preview,
          entropyBits: match.entropyBits,
        });
      }

      currentLine += 1;
      continue;
    }

    if (rawLine.startsWith(" ")) {
      currentLine += 1;
    }
  }

  return { blockedFiles, findings, truncatedLines };
}
