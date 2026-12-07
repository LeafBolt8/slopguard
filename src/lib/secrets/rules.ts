/**
 * Secret rules SG-SEC-001 .. SG-SEC-010.
 *
 * Two invariants hold for every rule in this file:
 *
 * 1. The raw secret never leaves the matcher. Each hit is immediately passed to
 *    `redactSecret`, and only the redacted preview is returned, so a finding can
 *    never hold or serialize secret material (Invariant B.1).
 * 2. Every pattern is a single bounded character-class quantifier with no
 *    nested or overlapping repetition, and the caller truncates each line to
 *    `MAX_SCAN_LINE_LENGTH` first. There is no backtracking blow-up.
 */

import {
  ENTROPY_CONFIG,
  SENSITIVE_ASSIGNMENT_IDENTIFIERS,
} from "@/lib/constants/security";
import { redactSecret } from "@/lib/security/redact";
import type { SecretRuleId } from "@/types/slopguard";

import { calculateShannonEntropy, isDummySecretValue } from "./entropy";

export interface SecretRuleMatch {
  ruleId: SecretRuleId;
  ruleName: string;
  /** Already redacted: `********` or `4...4`. */
  preview: string;
  entropyBits: number | null;
}

interface SecretRuleHit {
  raw: string;
  entropyBits: number | null;
}

interface SecretRuleDefinition {
  id: SecretRuleId;
  name: string;
  find: (line: string) => SecretRuleHit | null;
}

const ENTROPY_DECIMALS = 1_000;

const PRIVATE_KEY_PATTERN = /-----BEGIN (?:RSA|EC|OPENSSH|DSA|PGP|PRIVATE) PRIVATE KEY-----/;
const AWS_ACCESS_KEY_ID_PATTERN = /(?:AKIA|ASIA)[0-9A-Z]{16}/;
const AWS_SECRET_ASSIGNMENT_PATTERN =
  /aws_secret_access_key\s*[:=]\s*["']?([A-Za-z0-9/+=]{20,})["']?/i;
const GITHUB_TOKEN_PATTERN = /\b(?:ghp_|gho_|ghu_|ghs_|ghr_|github_pat_)[A-Za-z0-9_]{16,}/;
const AI_PROVIDER_KEY_PATTERNS: readonly RegExp[] = [
  /\bsk-ant-[A-Za-z0-9_-]{20,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
];
const DATABASE_URI_PATTERN =
  /(?:postgres|postgresql|mysql|mongodb\+srv|mongodb|redis|rediss):\/\/[^:\s]+:[^@\s]+@/;
const STRIPE_KEY_PATTERN = /(?:sk_live_|rk_live_|whsec_)[0-9a-zA-Z]{16,}/;
const GCP_API_KEY_PATTERN = /AIza[0-9A-Za-z_-]{35}/;
const GCP_SERVICE_ACCOUNT_PATTERN = /"type"\s*:\s*"service_account"/;
const SLACK_TOKEN_PATTERN = /xox[baprs]-[0-9A-Za-z-]{10,}/;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/;

const ASSIGNMENT_IDENTIFIER_ALTERNATION = SENSITIVE_ASSIGNMENT_IDENTIFIERS.join("|");
const ASSIGNMENT_PATTERN = new RegExp(
  `(?:^|[^A-Za-z0-9])(${ASSIGNMENT_IDENTIFIER_ALTERNATION})["']?\\s*[:=]\\s*("[^"]*"|'[^']*'|[^\\s,;]+)`,
  "i",
);

const SURROUNDING_QUOTES = /^["'](.*)["']$/s;

function firstMatch(line: string, pattern: RegExp): SecretRuleHit | null {
  const match = pattern.exec(line);

  if (match === null || match[0].length === 0) {
    return null;
  }

  return { raw: match[0], entropyBits: null };
}

function firstCapture(line: string, pattern: RegExp, group: number): SecretRuleHit | null {
  const value = pattern.exec(line)?.[group];

  if (typeof value !== "string" || value.length === 0) {
    return null;
  }

  return { raw: value, entropyBits: null };
}

function firstOfAny(line: string, patterns: readonly RegExp[]): SecretRuleHit | null {
  for (const pattern of patterns) {
    const hit = firstMatch(line, pattern);

    if (hit !== null) {
      return hit;
    }
  }

  return null;
}

function stripQuotes(value: string): string {
  const match = SURROUNDING_QUOTES.exec(value);

  return match?.[1] ?? value;
}

/**
 * SG-SEC-010: a sensitive identifier assigned a long, high-entropy literal.
 * Length, dummy-shape and entropy gates all run before a finding is produced.
 */
function findHighEntropyAssignment(line: string): SecretRuleHit | null {
  const match = ASSIGNMENT_PATTERN.exec(line);
  const captured = match?.[2];

  if (captured === undefined) {
    return null;
  }

  const value = stripQuotes(captured);

  if (value.length < ENTROPY_CONFIG.ENTROPY_MIN_LENGTH) {
    return null;
  }

  if (isDummySecretValue(value)) {
    return null;
  }

  const entropyBits = calculateShannonEntropy(value);

  if (entropyBits < ENTROPY_CONFIG.ENTROPY_THRESHOLD_BITS) {
    return null;
  }

  return { raw: value, entropyBits: Math.round(entropyBits * ENTROPY_DECIMALS) / ENTROPY_DECIMALS };
}

export const MAX_SECRET_MASKS = 50;

const RULES: readonly SecretRuleDefinition[] = [
  {
    id: "SG-SEC-001",
    name: "Private Keys",
    find: (line) => firstMatch(line, PRIVATE_KEY_PATTERN),
  },
  {
    id: "SG-SEC-002",
    name: "AWS Keys",
    find: (line) =>
      firstMatch(line, AWS_ACCESS_KEY_ID_PATTERN) ??
      firstCapture(line, AWS_SECRET_ASSIGNMENT_PATTERN, 1),
  },
  {
    id: "SG-SEC-003",
    name: "GitHub Tokens",
    find: (line) => firstMatch(line, GITHUB_TOKEN_PATTERN),
  },
  {
    id: "SG-SEC-004",
    name: "AI Provider Keys",
    find: (line) => firstOfAny(line, AI_PROVIDER_KEY_PATTERNS),
  },
  {
    id: "SG-SEC-005",
    name: "Database and Redis URIs",
    find: (line) => firstMatch(line, DATABASE_URI_PATTERN),
  },
  {
    id: "SG-SEC-006",
    name: "Stripe Keys",
    find: (line) => firstMatch(line, STRIPE_KEY_PATTERN),
  },
  {
    id: "SG-SEC-007",
    name: "GCP and Firebase",
    find: (line) =>
      firstMatch(line, GCP_API_KEY_PATTERN) ?? firstMatch(line, GCP_SERVICE_ACCOUNT_PATTERN),
  },
  {
    id: "SG-SEC-008",
    name: "Slack Tokens",
    find: (line) => firstMatch(line, SLACK_TOKEN_PATTERN),
  },
  {
    id: "SG-SEC-009",
    name: "JWT Tokens",
    find: (line) => firstMatch(line, JWT_PATTERN),
  },
  {
    id: "SG-SEC-010",
    name: "High-Entropy Assignments",
    find: findHighEntropyAssignment,
  },
];

/**
 * Run every rule over one already-truncated line.
 *
 * At most one finding per rule per line, in rule-id order, so output is
 * deterministic. The raw match is redacted here and dropped.
 */
/**
 * Replace every secret-shaped value in `input` with its redacted preview.
 *
 * This is the only sanctioned way to turn scanned text into displayable text:
 * the matcher keeps the raw value, `redactSecret` renders the preview, and the
 * raw value is dropped before the caller ever sees the string. The loop is
 * bounded so a rule that keeps matching cannot spin.
 */
export function redactSecretsInText(input: string): string {
  let masked = input;

  for (const rule of RULES) {
    for (let iteration = 0; iteration < MAX_SECRET_MASKS; iteration += 1) {
      const hit = rule.find(masked);

      if (hit === null) {
        break;
      }

      const index = masked.indexOf(hit.raw);

      if (index === -1) {
        break;
      }

      masked =
        masked.slice(0, index) +
        redactSecret(hit.raw) +
        masked.slice(index + hit.raw.length);
    }
  }

  return masked;
}

export function evaluateSecretRules(line: string): SecretRuleMatch[] {
  const matches: SecretRuleMatch[] = [];

  if (line.length === 0) {
    return matches;
  }

  for (const rule of RULES) {
    const hit = rule.find(line);

    if (hit === null) {
      continue;
    }

    matches.push({
      ruleId: rule.id,
      ruleName: rule.name,
      preview: redactSecret(hit.raw),
      entropyBits: hit.entropyBits,
    });
  }

  return matches;
}
