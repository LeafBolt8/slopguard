import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export function Panel({ title, description, children }: PanelProps) {
  return (
    <section className="min-w-0 rounded-lg border border-subtle bg-surface">
      <header className="min-w-0 border-b border-subtle px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide text-primary">{title}</h2>
        {description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}
      </header>
      <div className="min-w-0 px-4 py-4">{children}</div>
    </section>
  );
}
