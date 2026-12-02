/**
 * Install-script analysis.
 *
 * `preinstall`, `install` and `postinstall` bodies are the cheapest place to
 * hide a download-and-execute. Matching uses `String.prototype.includes` over a
 * lowercased line — a linear scan with no backtracking — so a hostile script
 * body cannot cause catastrophic regex behaviour. Every line is truncated to
 * `ENTROPY_CONFIG.MAX_SCAN_LINE_LENGTH` before it is inspected.
 *
 * Findings record positions and pattern names only, never the script text, so
 * nothing from an untrusted manifest can leak into `.slopguard/audit.json`.
 */

import {
  DANGEROUS_LIFECYCLE_PATTERNS,
  ENTROPY_CONFIG,
  LIFECYCLE_SCRIPT_NAMES,
} from "@/lib/constants/security";

export interface LifecycleFinding {
  scriptName: string;
  pattern: string;
  /** 1-based line number inside the script body. */
  line: number;
}

export interface LifecycleAnalysis {
  findings: LifecycleFinding[];
  matchedPatterns: string[];
  truncatedScripts: string[];
  dangerous: boolean;
}

const LINE_BREAK_PATTERN = /\r\n|\r|\n/;

const NORMALIZED_PATTERNS: readonly string[] = DANGEROUS_LIFECYCLE_PATTERNS.map((pattern) =>
  pattern.toLowerCase(),
);

/** Characters that continue a token: `sh` inside `finish` is not a shell. */
const TOKEN_CHARACTER_PATTERN = /[a-z0-9_.$-]/;

function isTokenCharacter(character: string): boolean {
  return character.length > 0 && TOKEN_CHARACTER_PATTERN.test(character);
}

/**
 * Whole-token matching, never a substring.
 *
 * `node scripts/finish.js` must not match `sh`, and `publish` must not match
 * either `sh` or `b`-style fragments, while `curl | bash` still matches
 * `curl` and `bash`. A boundary is any character outside the token set.
 */
function matchesToken(haystack: string, needle: string): boolean {
  // `cmd.exe`, `process.env` and `Buffer.from` carry a dot themselves, which
  // already makes them specific; `process.env.X` must still match `process.env`.
  if (needle.includes(".")) {
    return haystack.includes(needle);
  }

  let index = haystack.indexOf(needle);

  while (index !== -1) {
    const before = index === 0 ? "" : (haystack[index - 1] ?? "");
    const after = haystack[index + needle.length] ?? "";

    if (!isTokenCharacter(before) && !isTokenCharacter(after)) {
      return true;
    }

    index = haystack.indexOf(needle, index + 1);
  }

  return false;
}

const MAX_FINDINGS = LIFECYCLE_SCRIPT_NAMES.length * NORMALIZED_PATTERNS.length;

/**
 * Inspect the lifecycle scripts of one package manifest.
 *
 * At most one finding is recorded per (`scriptName`, `pattern`) pair, at the
 * first matching line, which keeps the result deterministic and bounded by
 * `MAX_FINDINGS` regardless of payload size.
 */
export function analyzeLifecycleScripts(
  scripts: Record<string, string> | null | undefined,
): LifecycleAnalysis {
  const findings: LifecycleFinding[] = [];
  const matchedPatterns: string[] = [];
  const truncatedScripts: string[] = [];

  if (scripts === null || scripts === undefined) {
    return { findings, matchedPatterns, truncatedScripts, dangerous: false };
  }

  const maxLineLength = ENTROPY_CONFIG.MAX_SCAN_LINE_LENGTH;

  for (const scriptName of LIFECYCLE_SCRIPT_NAMES) {
    if (findings.length >= MAX_FINDINGS) {
      break;
    }

    const body = scripts[scriptName];

    if (typeof body !== "string" || body.length === 0) {
      continue;
    }

    const lines = body.split(LINE_BREAK_PATTERN);
    let truncated = false;

    for (let index = 0; index < lines.length; index += 1) {
      const rawLine = lines[index] ?? "";

      if (rawLine.length > maxLineLength) {
        truncated = true;
      }

      const line = rawLine.length > maxLineLength ? rawLine.slice(0, maxLineLength) : rawLine;
      const haystack = line.toLowerCase();

      for (const pattern of NORMALIZED_PATTERNS) {
        if (!matchesToken(haystack, pattern)) {
          continue;
        }

        const alreadyRecorded = findings.some(
          (finding) => finding.scriptName === scriptName && finding.pattern === pattern,
        );

        if (alreadyRecorded) {
          continue;
        }

        findings.push({ scriptName, pattern, line: index + 1 });

        if (!matchedPatterns.includes(pattern)) {
          matchedPatterns.push(pattern);
        }
      }
    }

    if (truncated && !truncatedScripts.includes(scriptName)) {
      truncatedScripts.push(scriptName);
    }
  }

  return { findings, matchedPatterns, truncatedScripts, dangerous: findings.length > 0 };
}
