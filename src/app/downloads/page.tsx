import { ShieldPage } from "@/components/command-centre/ShieldPage";
import { getModuleStatus } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

export default async function DownloadsPage() {
  const status = await getModuleStatus("drop");

  return (
    <ShieldPage
      status={status}
      protects={[
        "Files that pretend to be one kind of document but contain another.",
        "Archives that try to write outside the folder you chose.",
        "Where a file really came from, using its Windows origin mark.",
      ]}
    />
  );
}
