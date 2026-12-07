import { ShieldPage } from "@/components/command-centre/ShieldPage";
import { getModuleStatus } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

export default async function PastePage() {
  const status = await getModuleStatus("clip");

  return (
    <ShieldPage
      status={status}
      protects={[
        "Invisible characters hidden inside copied text, including tag characters and bidirectional overrides.",
        "Text that turns into a command when pasted into a terminal.",
        "Links that look like a login page you know but lead somewhere else.",
      ]}
    />
  );
}
