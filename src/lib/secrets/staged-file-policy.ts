/**
 * Staged filename policy.
 *
 * A blocked filename is a policy violation on its own, regardless of content.
 * The allowlist is evaluated first, so `.env.example` can never be caught by
 * the `.env.*` rule behind it.
 */

import { basename } from "node:path";

import { BLOCKED_STAGED_FILES } from "@/lib/constants/security";

export interface StagedFileEvaluation {
  blocked: boolean;
  allowedByException: boolean;
  reason: string | null;
}

/**
 * Glob support is deliberately tiny and total: `*.suffix`, `prefix.*` and exact
 * names. That covers every entry in `BLOCKED_STAGED_FILES` without a matcher
 * that can backtrack.
 */
function matchesPattern(fileName: string, pattern: string): boolean {
  if (pattern.startsWith("*.")) {
    return fileName.endsWith(pattern.slice(1));
  }

  if (pattern.endsWith(".*")) {
    const prefix = pattern.slice(0, pattern.length - 1);
    return fileName === prefix.slice(0, prefix.length - 1) || fileName.startsWith(prefix);
  }

  return fileName === pattern;
}

/**
 * Basename matching is case-insensitive on every platform: `ID_RSA` and
 * `Secrets.PEM` are as dangerous on POSIX as their lowercase spellings.
 */
export function evaluateStagedFilePath(filePath: string): StagedFileEvaluation {
  const fileName = basename(filePath.trim()).toLowerCase();

  if (fileName.length === 0) {
    return { blocked: false, allowedByException: false, reason: null };
  }

  for (const exception of BLOCKED_STAGED_FILES.allowlist) {
    if (matchesPattern(fileName, exception)) {
      return { blocked: false, allowedByException: true, reason: null };
    }
  }

  for (const pattern of BLOCKED_STAGED_FILES.patterns) {
    if (matchesPattern(fileName, pattern)) {
      return {
        blocked: true,
        allowedByException: false,
        reason: `the filename matches the blocked "${pattern}" pattern`,
      };
    }
  }

  return { blocked: false, allowedByException: false, reason: null };
}
