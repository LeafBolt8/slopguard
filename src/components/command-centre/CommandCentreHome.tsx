import Link from "next/link";

import { ModuleStatusCard } from "@/components/command-centre/ModuleStatusCard";
import { MODULE_STATE_LABELS } from "@/lib/core/contracts";
import { nextRecommendedAction } from "@/lib/dashboard/module-status";
import type { ModuleStatus } from "@/lib/core/contracts";

function attentionLine(statuses: readonly ModuleStatus[]): string {
  const blocked = statuses.filter((status) => status.state === "action_needed").length;

  if (blocked > 0) {
    return blocked === 1
      ? "One shield found something that needs your decision."
      : `${blocked} shields found something that needs your decision.`;
  }

  const unchecked = statuses.filter((status) => status.state === "not_checked_yet").length;

  if (unchecked === statuses.length) {
    return "Nothing needs a decision. None of the five shields has an answer for this computer yet.";
  }

  if (unchecked > 0) {
    return unchecked === 1
      ? "Nothing needs a decision. One shield has no recent answer."
      : `Nothing needs a decision. ${unchecked} shields have no recent answer.`;
  }

  return "Nothing needs your attention right now. Every shield has a recent answer.";
}

/** `/` — the answer first, then the five shields, then one next step. */
export function CommandCentreHome({ statuses }: { statuses: readonly ModuleStatus[] }) {
  const recommended = nextRecommendedAction(statuses);

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <header className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Overview</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">
          Five shields look after this computer. Each one answers with one of five plain state words,
          and nothing leaves this machine.
        </p>
      </header>

      <section
        aria-label="What needs your attention right now"
        className="min-w-0 rounded-lg border border-strong bg-surface px-4 py-5 sm:px-5"
      >
        <p className="text-lg font-semibold tracking-tight text-primary">
          What needs your attention right now
        </p>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
          {attentionLine(statuses)}
        </p>
        <div className="mt-4 flex min-w-0 flex-col gap-1 border-t border-subtle pt-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-primary">{recommended.title}</p>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-secondary">
              {recommended.body}
            </p>
          </div>
          <Link
            href={recommended.href}
            className="shrink-0 text-sm font-medium text-accent hover:underline"
          >
            {recommended.label}
          </Link>
        </div>
      </section>

      <section aria-label="The five shields" className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight text-primary">The five shields</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
          A shield is only marked with good news when it has evidence. Stale evidence reads as{" "}
          {MODULE_STATE_LABELS.not_checked_yet.toLowerCase()}.
        </p>
        <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {statuses.map((status) => (
            <ModuleStatusCard key={status.module} status={status} />
          ))}
        </div>
      </section>
    </div>
  );
}
