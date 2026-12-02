import { BenchmarkDashboard } from "@/components/dashboard/views";
import { loadAuditStore } from "@/lib/dashboard/audit-view";

export const dynamic = "force-dynamic";

export default function BenchmarkPage() {
  return <BenchmarkDashboard store={loadAuditStore()} />;
}
