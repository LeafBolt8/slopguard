import { ShieldPage } from "@/components/command-centre/ShieldPage";
import { getModuleStatus } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

const TOOLS = [
  {
    href: "/supply-chain",
    label: "Packages & Dependencies",
    body: "Every package already scored on this computer, newest first.",
  },
  {
    href: "/secrets",
    label: "Staged Secrets",
    body: "Passwords and keys caught before a commit, always masked.",
  },
  {
    href: "/benchmark",
    label: "Self-Test Benchmark",
    body: "Sixty attack drills that prove the detectors still work.",
  },
  {
    href: "/status",
    label: "Project Status",
    body: "Whether each local project still has its protection in place.",
  },
] as const;

export default async function AppsPage() {
  const status = await getModuleStatus("slop");

  return (
    <ShieldPage
      status={status}
      protects={[
        "Package names that do not exist on npm, often invented by an AI tool and later registered by someone else.",
        "Install scripts that download or run more code the moment a package is added.",
        "Lookalike package names one or two letters away from a popular package.",
        "Rules written for a coding assistant that quietly weaken this project.",
      ]}
      tools={TOOLS}
    />
  );
}
