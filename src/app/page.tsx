import { PostureDashboard } from "@/components/dashboard/views";
import { loadAuditStore } from "@/lib/dashboard/audit-view";

export const dynamic = "force-dynamic";

export default function PostureOverviewPage() {
  return <PostureDashboard store={loadAuditStore()} />;
}
