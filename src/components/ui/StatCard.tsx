interface StatCardProps {
  label: string;
  value: string | number;
  hint: string;
  tone?: "neutral" | "pass" | "warn" | "block" | "info";
}

const TONE_CLASS: Record<NonNullable<StatCardProps["tone"]>, string> = {
  neutral: "text-primary",
  pass: "text-pass",
  warn: "text-warn",
  block: "text-block",
  info: "text-info",
};

export function StatCard({ label, value, hint, tone = "neutral" }: StatCardProps) {
  return (
    <div className="min-w-0 rounded-lg border border-subtle bg-surface px-4 py-4">
      <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${TONE_CLASS[tone]}`}>
        {value}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-secondary">{hint}</p>
    </div>
  );
}
