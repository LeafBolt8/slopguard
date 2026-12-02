import { SecretGatekeeperLog } from "@/components/dashboard/views";
import { loadAuditStore } from "@/lib/dashboard/audit-view";

export const dynamic = "force-dynamic";

export default function SecretsPage() {
  return <SecretGatekeeperLog store={loadAuditStore()} />;
}
