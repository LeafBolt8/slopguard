import Link from "next/link";

import { ModuleStateBadge } from "@/components/shell/ModuleStateBadge";
import { TechnicalDetailsDrawer } from "@/components/shell/TechnicalDetailsDrawer";
import { MODULE_PLAIN_METADATA, type ModuleStatus } from "@/lib/core/contracts";
import { moduleHref } from "@/lib/dashboard/module-status";

function formatTimestamp(value: string | null): string {
  if (value === null) {
    return "No record";
  }

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : value;
}

/** One shield's current answer, with its evidence kept out of the way. */
export function ModuleStatusCard({ status }: { status: ModuleStatus }) {
  const metadata = MODULE_PLAIN_METADATA[status.module];

  return (
    <article
      aria-label={`${metadata.title} status`}
      className="flex min-w-0 flex-col justify-between rounded-lg border border-subtle bg-surface px-4 py-4"
    >
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-primary">{metadata.title}</h2>
          <ModuleStateBadge state={status.state} />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-secondary">{status.plainSummary}</p>
        {status.setupHint === null ? null : (
          <p className="mt-2 text-xs leading-relaxed text-muted">{status.setupHint}</p>
        )}
      </div>

      <div className="mt-3 min-w-0">
        <Link
          href={moduleHref(status.module)}
          className="text-sm font-medium text-accent hover:underline"
        >
          Open {metadata.title}
        </Link>

        <TechnicalDetailsDrawer>
          <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <dt className="text-muted">Shield key</dt>
            <dd className="font-mono break-all text-secondary">{status.module}</dd>
            <dt className="text-muted">State code</dt>
            <dd className="font-mono break-all text-secondary">{status.state}</dd>
            <dt className="text-muted">Last checked</dt>
            <dd className="font-mono break-all text-secondary">
              {formatTimestamp(status.lastCheckedAt)}
            </dd>
            <dt className="text-muted">Freshness window</dt>
            <dd className="font-mono text-secondary">{status.freshnessWindowMs} ms</dd>
            <dt className="text-muted">Heartbeat</dt>
            <dd className="font-mono break-all text-secondary">
              {formatTimestamp(status.heartbeatAt)}
            </dd>
          </dl>
        </TechnicalDetailsDrawer>
      </div>
    </article>
  );
}
