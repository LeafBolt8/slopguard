/**
 * Plain-English identity of every `clip` rule.
 *
 * Rule ids live here and in `technicalDetails` only: a primary surface shows
 * `title`, `summary` and `recommendedAction`, never `WG-CLIP-*`.
 */

import type { FindingSeverity } from "@/lib/core/contracts";

export const CLIP_RULE_IDS = Object.freeze({
  HIDDEN_UNICODE: "WG-CLIP-001",
  BIDI_OVERRIDE: "WG-CLIP-002",
  UNICODE_TAG: "WG-CLIP-003",
  ANSI_ESCAPE: "WG-CLIP-004",
  CLICKFIX: "WG-CLIP-005",
  OBFUSCATED_COMMAND: "WG-CLIP-006",
  EMBEDDED_SECRET: "WG-CLIP-007",
  DANGEROUS_SCHEME: "WG-CLIP-008",
  USERINFO_SPOOF: "WG-CLIP-009",
  PUNYCODE_LOOKALIKE: "WG-CLIP-010",
  OAUTH_ABUSE: "WG-CLIP-011",
  RISKY_DOWNLOAD: "WG-CLIP-012",
} as const);

export type ClipRuleId = (typeof CLIP_RULE_IDS)[keyof typeof CLIP_RULE_IDS];

export interface ClipRuleCopy {
  readonly name: string;
  readonly title: string;
  readonly summary: string;
  readonly action: string;
  readonly defaultSeverity: FindingSeverity;
}

export const CLIP_RULES: Readonly<Record<ClipRuleId, ClipRuleCopy>> = Object.freeze({
  "WG-CLIP-001": {
    name: "Hidden characters",
    title: "Invisible characters in this text",
    summary: "Some characters here do not show on screen, so the text may not say what it looks like.",
    action: "Do not paste this into a terminal. Open the technical details to see exactly what is hidden.",
    defaultSeverity: "medium",
  },
  "WG-CLIP-002": {
    name: "Direction override",
    title: "Text that can run backwards on screen",
    summary: "A character here can reverse how the rest of the text is displayed.",
    action: "Do not trust the order of this text. Ask where it came from before using it.",
    defaultSeverity: "high",
  },
  "WG-CLIP-003": {
    name: "Tag characters",
    title: "An invisible message inside this text",
    summary: "Hidden characters here can carry instructions that a person cannot see.",
    action: "Do not paste this into a coding assistant or a terminal. Copy it again from the original source.",
    defaultSeverity: "high",
  },
  "WG-CLIP-004": {
    name: "Terminal codes",
    title: "Terminal codes hidden in this text",
    summary: "Text copied from a terminal can contain codes that change what the terminal shows.",
    action: "Paste only the plain command you recognise, or retype it by hand.",
    defaultSeverity: "high",
  },
  "WG-CLIP-005": {
    name: "Paste-and-run lure",
    title: "A copied command that downloads and runs something",
    summary: "This looks like instructions that fetch something from the internet and run it immediately.",
    action: "Do not run it. Close the page that gave you this text and check the problem another way.",
    defaultSeverity: "critical",
  },
  "WG-CLIP-006": {
    name: "Disguised command",
    title: "A disguised PowerShell command",
    summary: "This command is written so its real instructions are hard to read.",
    action: "Do not run it. Ask for the plain command in writing from a source you trust.",
    defaultSeverity: "high",
  },
  "WG-CLIP-007": {
    name: "Password or key",
    title: "A password or key in this text",
    summary: "A value here looks like a password, token or key that should stay private.",
    action: "Do not paste this into a chat, a document or a website. Replace the key if it was shared.",
    defaultSeverity: "medium",
  },
  "WG-CLIP-008": {
    name: "Unusual link type",
    title: "A link that does not open a normal web page",
    summary: "This link uses a scheme that can run something or open a local file instead of a website.",
    action: "Do not open it. Go to the organisation's website yourself and find the page there.",
    defaultSeverity: "high",
  },
  "WG-CLIP-009": {
    name: "Disguised address",
    title: "A link pretending to be another site",
    summary: "The address shows a familiar name before an @, but the link actually goes somewhere else.",
    action: "Do not sign in through this link. Open the service directly in a new tab.",
    defaultSeverity: "high",
  },
  "WG-CLIP-010": {
    name: "Lookalike address",
    title: "A lookalike website address",
    summary: "This address uses encoded characters to imitate a well-known company.",
    action: "Do not sign in here. Type the company's address yourself or use a saved bookmark.",
    defaultSeverity: "high",
  },
  "WG-CLIP-011": {
    name: "Sign-in request",
    title: "A sign-in link that asks for a lot of access",
    summary: "This sign-in link sends you somewhere unexpected or asks for wide access to an account.",
    action: "Do not approve it. Open the service directly and check your account's connected apps.",
    defaultSeverity: "high",
  },
  "WG-CLIP-012": {
    name: "Direct download",
    title: "A link that downloads a program directly",
    summary: "This link points straight at a program or script rather than a normal page.",
    action: "Only continue if you expected this exact file. Check the publisher on their own website first.",
    defaultSeverity: "medium",
  },
});
