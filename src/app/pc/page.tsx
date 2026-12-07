import { ShieldPage } from "@/components/command-centre/ShieldPage";
import { getModuleStatus } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

export default async function PcPage() {
  const status = await getModuleStatus("host");

  return (
    <ShieldPage
      status={status}
      protects={[
        "Programs that start with Windows and are easy to forget about.",
        "Anything listening on a network port, including remote-control tools.",
        "Startup entries that changed since the last approved baseline.",
      ]}
    />
  );
}
