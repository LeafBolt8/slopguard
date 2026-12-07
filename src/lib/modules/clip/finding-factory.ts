/**
 * One constructor for every `clip` finding.
 *
 * Two invariants:
 *   1. `title`, `summary` and `recommendedAction` come from `clip-rules.ts`, so
 *      no caller can put a rule id or a raw snippet on a primary surface.
 *   2. The id is derived from the rule, subject, detail, evidence and line, not
 *      from the clock, so scanning the same text twice yields the same ids.
 *      `discoveredAt` is the only time-dependent field.
 */

import { createHash } from "node:crypto";

import type { Finding, FindingLocation, FindingSeverity } from "@/lib/core/contracts";

import { CLIP_RULES, type ClipRuleId } from "./clip-rules";

export const CLIP_FINDING_ID_PREFIX = "clip";
export const CLIP_FINDING_ID_HASH_CHARS = 16;

export interface ClipFindingInput {
  readonly ruleId: ClipRuleId;
  readonly severity: FindingSeverity;
  /** What the finding is about: a source label, a host or a scheme. */
  readonly subject: string;
  /** Technical one-liner, shown only inside Technical details. */
  readonly detail: string;
  /** Already-redacted structured facts. Never a raw secret. */
  readonly evidence: Readonly<Record<string, string | number | boolean | null>>;
  readonly location?: FindingLocation | null;
  readonly now: Date;
}

function findingId(input: ClipFindingInput): string {
  const fingerprint = JSON.stringify({
    ruleId: input.ruleId,
    subject: input.subject,
    detail: input.detail,
    evidence: input.evidence,
    location: input.location ?? null,
  });
  const digest = createHash("sha256").update(fingerprint, "utf8").digest("hex");

  return `${CLIP_FINDING_ID_PREFIX}-${input.ruleId.toLowerCase()}-${digest.slice(0, CLIP_FINDING_ID_HASH_CHARS)}`;
}

/** Build one `Finding` with the catalogue's plain English and a stable id. */
export function createClipFinding(input: ClipFindingInput): Finding {
  const copy = CLIP_RULES[input.ruleId];

  return {
    id: findingId(input),
    module: "clip",
    ruleId: input.ruleId,
    ruleName: copy.name,
    severity: input.severity,
    title: copy.title,
    summary: copy.summary,
    recommendedAction: copy.action,
    technicalDetails: {
      detail: input.detail,
      evidence: input.evidence,
    },
    subject: input.subject,
    blocked: false,
    discoveredAt: input.now.toISOString(),
    location: input.location ?? null,
  };
}
