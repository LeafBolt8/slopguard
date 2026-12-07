import { ShieldPage } from "@/components/command-centre/ShieldPage";
import { getModuleStatus } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

export default async function EmailPage() {
  const status = await getModuleStatus("mail");

  return (
    <ShieldPage
      status={status}
      protects={[
        "A sender name that does not match the address behind it.",
        "Links whose visible text points somewhere other than where they lead.",
        "Attachments that would be dangerous if you opened them.",
      ]}
    />
  );
}
