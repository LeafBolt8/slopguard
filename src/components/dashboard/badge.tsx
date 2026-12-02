import type { ReactNode } from "react";

import { SEVERITY_TONE, toneBadgeStyle, VERDICT_TONE, type StatusTone } from "@/components/dashboard/tokens";
import type { BenchmarkVerdict, RiskSeverity } from "@/types/slopguard";

interface BadgeRootProps {
  tone: StatusTone;
  children: ReactNode;
  title?: string;
}

function BadgeRoot({ tone, children, title }: BadgeRootProps) {
  return (
    <span
      title={title}
      style={toneBadgeStyle(tone)}
      className="inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider"
    >
      {children}
    </span>
  );
}

interface SeverityBadgeProps {
  severity: RiskSeverity;
}

function SeverityBadge({ severity }: SeverityBadgeProps) {
  return <BadgeRoot tone={SEVERITY_TONE[severity]}>{severity}</BadgeRoot>;
}

interface VerdictBadgeProps {
  verdict: BenchmarkVerdict;
}

function VerdictBadge({ verdict }: VerdictBadgeProps) {
  return <BadgeRoot tone={VERDICT_TONE[verdict]}>{verdict}</BadgeRoot>;
}

interface BlockedBadgeProps {
  blocked: boolean;
  allowLabel?: string;
  blockLabel?: string;
}

function BlockedBadge({ blocked, allowLabel = "clean", blockLabel = "blocked" }: BlockedBadgeProps) {
  return (
    <BadgeRoot tone={blocked ? "block" : "pass"}>{blocked ? blockLabel : allowLabel}</BadgeRoot>
  );
}

/**
 * Compound badge API: `Badge.Severity`, `Badge.Verdict`, `Badge.Blocked`.
 * Severity and verdict tones are fixed by `tokens.ts`, so a caller cannot
 * invent a colour for a risk level.
 */
export const Badge = Object.assign(BadgeRoot, {
  Severity: SeverityBadge,
  Verdict: VerdictBadge,
  Blocked: BlockedBadge,
});
