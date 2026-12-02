import type { ReactNode } from "react";

import { toneTextStyle, type StatusTone } from "@/components/dashboard/tokens";

export function MetricsGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
  );
}

interface MetricProps {
  label: string;
  value: string | number;
  hint: string;
  tone?: StatusTone;
}

function Metric({ label, value, hint, tone = "neutral" }: MetricProps) {
  return (
    <div className="min-w-0 rounded-lg border border-subtle bg-surface px-4 py-4">
      <p className="truncate text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      <p
        style={toneTextStyle(tone)}
        className="mt-2 font-mono text-3xl font-semibold tabular-nums"
      >
        {value}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-secondary">{hint}</p>
    </div>
  );
}

/** Compound metric API: `Metrics` grid with `Metrics.Item` tiles. */
export const Metrics = Object.assign(MetricsGrid, { Item: Metric });
