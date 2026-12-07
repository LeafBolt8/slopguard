import Link from "next/link";

import { ModuleCheckButton } from "@/components/command-centre/ModuleCheckButton";
import { ModuleStateBadge } from "@/components/shell/ModuleStateBadge";
import { TechnicalDetailsDrawer } from "@/components/shell/TechnicalDetailsDrawer";
import {
  MODULE_PLAIN_METADATA,
  type GuardModuleId,
  type ModuleStatus,
} from "@/lib/core/contracts";

interface ShieldPageProps {
  status: ModuleStatus;
  /** Everyday words for what this shield looks at. */
  protects: readonly string[];
  /** The tools that already exist for this shield, if any. */
  tools?: readonly { href: string; label: string; body: string }[];
}

const SHIELD_DETAIL: Readonly<Record<GuardModuleId, string>> = Object.freeze({
  slop: "Packages, dependency manifests and the rules given to coding assistants.",
  clip: "Text copied from a web page, chat, terminal or video, including hidden characters.",
  host: "Programs that start with Windows and anything listening on a network port.",
  drop: "Files that arrive from a browser, a chat or an archive, including their origin mark.",
  mail: "A saved email file: who really sent it, where its links lead, and what it attaches.",
});

/** One shield page: the answer first, the evidence underneath. */
export function ShieldPage({ status, protects, tools = [] }: ShieldPageProps) {
  const metadata = MODULE_PLAIN_METADATA[status.module];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <header className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
            {metadata.title}
          </h1>
          <ModuleStateBadge state={status.state} />
        </div>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">
          {metadata.description} {status.plainSummary}
        </p>
      </header>

      <section
        aria-label={`${metadata.title} check`}
        className="min-w-0 rounded-lg border border-subtle bg-surface px-4 py-5"
      >
        <h2 className="text-sm font-semibold tracking-wide text-primary">Run this shield</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
          {status.setupHint ??
            "A check reads what is already on this computer. Nothing is uploaded and nothing is changed."}
        </p>
        <div className="mt-3">
          <ModuleCheckControl moduleId={status.module} />
        </div>
      </section>

      <section aria-label="What this shield looks at" className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight text-primary">
          What this shield protects against
        </h2>
        <ul className="mt-3 flex max-w-2xl list-disc flex-col gap-2 pl-5 text-sm leading-relaxed text-secondary">
          {protects.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {tools.length === 0 ? null : (
        <section aria-label="Existing tools for this shield" className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-primary">Tools you can use now</h2>
          <ul className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {tools.map((tool) => (
              <li key={tool.href} className="min-w-0 rounded-lg border border-subtle bg-surface px-4 py-3">
                <Link href={tool.href} className="text-sm font-medium text-accent hover:underline">
                  {tool.label}
                </Link>
                <p className="mt-1 text-xs leading-relaxed text-secondary">{tool.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <TechnicalDetailsDrawer>
        <dl className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          <dt className="text-muted">Shield key</dt>
          <dd className="font-mono break-all text-secondary">{status.module}</dd>
          <dt className="text-muted">State code</dt>
          <dd className="font-mono break-all text-secondary">{status.state}</dd>
          <dt className="text-muted">Scope</dt>
          <dd className="text-secondary">{SHIELD_DETAIL[status.module]}</dd>
          <dt className="text-muted">Last checked</dt>
          <dd className="font-mono break-all text-secondary">{status.lastCheckedAt ?? "No record"}</dd>
          <dt className="text-muted">Freshness window</dt>
          <dd className="font-mono text-secondary">{status.freshnessWindowMs} ms</dd>
        </dl>
      </TechnicalDetailsDrawer>
    </div>
  );
}

function ModuleCheckControl({ moduleId }: { moduleId: GuardModuleId }) {
  return <ModuleCheckButton moduleId={moduleId} />;
}
