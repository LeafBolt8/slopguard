import { CommandCentreHome } from "@/components/command-centre/CommandCentreHome";
import { PostureDashboard } from "@/components/dashboard/views";
import { loadAuditStore } from "@/lib/dashboard/audit-view";
import { getAllModuleStatuses } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

/**
 * The command centre home. The five-shield answer comes first; the existing
 * protection tools stay below it so every one-click flow keeps its home.
 */
export default async function PostureOverviewPage() {
  const statuses = await getAllModuleStatuses();

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <CommandCentreHome statuses={statuses} />

      <section
        aria-label="Project protection tools"
        className="min-w-0 border-t border-strong pt-8"
      >
        <PostureDashboard store={loadAuditStore()} hideHeader />
      </section>
    </div>
  );
}
