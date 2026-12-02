/**
 * Tone mapping for dashboard chrome.
 *
 * Every colour a badge, metric or verdict can take resolves to a name in
 * `THEME_TOKENS` — there is no literal colour anywhere in the component tree.
 */

import type { CSSProperties } from "react";

import { THEME_TOKENS } from "@/lib/constants/theme";
import type { BenchmarkVerdict, RiskSeverity } from "@/types/slopguard";

export type StatusTone = "neutral" | "pass" | "warn" | "block" | "info";

export const SEVERITY_TONE: Record<RiskSeverity, StatusTone> = {
  LOW: "pass",
  MEDIUM: "warn",
  HIGH: "warn",
  CRITICAL: "block",
};

export const VERDICT_TONE: Record<BenchmarkVerdict, StatusTone> = {
  PASS: "pass",
  BLOCK: "block",
};

/** The only colour lookup in the dashboard: tone -> theme token. */
export const TONE_TOKEN: Record<StatusTone, string> = {
  neutral: THEME_TOKENS.TEXT_SECONDARY,
  pass: THEME_TOKENS.STATUS_PASS,
  warn: THEME_TOKENS.STATUS_WARN,
  block: THEME_TOKENS.STATUS_BLOCK,
  info: THEME_TOKENS.STATUS_INFO,
};

export function toneColor(tone: StatusTone): string {
  return TONE_TOKEN[tone];
}

export function toneBadgeStyle(tone: StatusTone): CSSProperties {
  return {
    color: TONE_TOKEN[tone],
    borderColor: TONE_TOKEN[tone],
    backgroundColor: "color-mix(in srgb, currentColor 14%, transparent)",
  };
}

export function toneTextStyle(tone: StatusTone): CSSProperties {
  return { color: TONE_TOKEN[tone] };
}
