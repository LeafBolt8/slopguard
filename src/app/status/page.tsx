import { ProjectStatusView } from "@/components/dashboard/project-status-view";
import { getProjectsProtectionStatus } from "@/lib/project/project-status";

export const dynamic = "force-dynamic";

export default function ProjectStatusPage() {
  return <ProjectStatusView status={getProjectsProtectionStatus()} />;
}
