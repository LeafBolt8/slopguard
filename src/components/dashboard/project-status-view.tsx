"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import { toneBadgeStyle, toneTextStyle, type StatusTone } from "@/components/dashboard/tokens";
import { describeProjectScan, formatProjectScanTime } from "@/lib/dashboard/plain-english";
import { formatFriendlyActionError } from "@/lib/project/project-errors";
import type {
  ProjectProtectionLevel,
  ProjectProtectionStatus,
  ProjectsProtectionStatus,
  SystemTerminalGuardStatus,
} from "@/types/slopguard";

interface ActionResponse {
  steps?: { action: string; status: string; detail: string }[];
  overallBlocked?: boolean;
  error?: string;
}

interface GuardResponse extends SystemTerminalGuardStatus {
  error?: string;
}

const LEVEL_TONE: Record<ProjectProtectionLevel, StatusTone> = {
  PROTECTED: "pass",
  NEEDS_REFRESH: "warn",
  UNPROTECTED: "block",
};

const HOOK_LABEL: Record<ProjectProtectionStatus["hookStatus"], string> = {
  UP_TO_DATE: "Up to date",
  OUTDATED: "Needs refresh",
  MISSING: "Not installed",
  NO_GIT: "No Git folder",
};

const HOOK_TONE: Record<ProjectProtectionStatus["hookStatus"], StatusTone> = {
  UP_TO_DATE: "pass",
  OUTDATED: "warn",
  MISSING: "warn",
  NO_GIT: "neutral",
};

interface ChecklistRow {
  label: string;
  value: string;
  tone: StatusTone;
}

function checklistRows(project: ProjectProtectionStatus): ChecklistRow[] {
  const packagesCurrent =
    project.lastScanAt !== null && !project.packageJsonChangedSinceScan && project.hasPackageJson;
  const packageValue = !project.hasPackageJson
    ? "No app packages"
    : project.packageJsonChangedSinceScan
      ? "Updated since last check"
      : project.lastScanAt === null
        ? "Not checked yet"
        : "Checked & up to date";
  const lastCheck =
    project.lastScanAt === null
      ? "Not checked yet"
      : project.lastScanSummary === null
        ? formatProjectScanTime(project.lastScanAt)
        : `${formatProjectScanTime(project.lastScanAt)} — ${describeProjectScan(project.lastScanSummary)}`;

  return [
    {
      label: "Commit Safety Hook",
      value: HOOK_LABEL[project.hookStatus],
      tone: HOOK_TONE[project.hookStatus],
    },
    {
      label: "AI Coding Rule (AGENTS.md)",
      value: project.hasAgentGuard ? "Active" : "Not added yet",
      tone: project.hasAgentGuard ? "pass" : "warn",
    },
    {
      label: "App Packages (package.json)",
      value: packageValue,
      tone: packagesCurrent ? "pass" : project.hasPackageJson ? "warn" : "neutral",
    },
    {
      label: "Last Safety Check",
      value: lastCheck,
      tone: project.lastScanAt === null ? "neutral" : "pass",
    },
  ];
}

const PRIMARY_BUTTON_CLASS =
  "rounded-md border border-accent bg-elevated px-3 py-1.5 text-sm text-accent hover:bg-surface disabled:opacity-60";

const SECONDARY_BUTTON_CLASS =
  "rounded-md border border-strong px-3 py-1.5 text-sm text-primary hover:bg-elevated disabled:opacity-60";

function guardOnOff(installed: boolean): string {
  return installed ? "On" : "Off";
}

function sameGuardStatus(
  left: SystemTerminalGuardStatus,
  right: SystemTerminalGuardStatus,
): boolean {
  return (
    left.installed === right.installed &&
    left.gitBashConfigured === right.gitBashConfigured &&
    left.powerShellConfigured === right.powerShellConfigured &&
    left.bashProfilePath === right.bashProfilePath &&
    left.powershellProfiles.length === right.powershellProfiles.length &&
    left.powershellProfiles.every((profile, index) => {
      const other = right.powershellProfiles[index];

      return (
        other !== undefined && other.path === profile.path && other.installed === profile.installed
      );
    })
  );
}

export function ProjectStatusView({ status }: { status: ProjectsProtectionStatus }) {
  const router = useRouter();
  const [guard, setGuard] = useState<SystemTerminalGuardStatus>(status.shellGuard);
  const [serverGuard, setServerGuard] = useState<SystemTerminalGuardStatus>(status.shellGuard);
  const [guardBusy, setGuardBusy] = useState(false);

  // `router.refresh()` re-renders this page on the server, but a `useState`
  // initializer only runs once. Adopting the refreshed props here is what keeps
  // `GIT BASH` / `POWERSHELL` in step with the button after an action instead of
  // showing `Off` beside “Terminal protection is on”.
  if (!sameGuardStatus(serverGuard, status.shellGuard)) {
    setServerGuard(status.shellGuard);
    setGuard(status.shellGuard);
  }
  const [guardMessage, setGuardMessage] = useState<string | null>(null);
  const [busyProject, setBusyProject] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ path: string; text: string; tone: StatusTone } | null>(
    null,
  );

  const turnOnGuard = useCallback(async () => {
    if (guardBusy) {
      return;
    }

    setGuardBusy(true);
    setGuardMessage(null);

    try {
      const response = await fetch("/api/project/shell-guard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "install" }),
      });
      const payload = (await response.json()) as GuardResponse;

      if (!response.ok) {
        setGuardMessage(
          payload.error ?? `Turning on terminal protection failed with HTTP ${response.status}.`,
        );
        return;
      }

      setGuard(payload);
      setGuardMessage("Terminal protection is on: future npm installs are checked for you.");
      router.refresh();
    } catch {
      setGuardMessage("The dashboard could not turn on terminal protection.");
    } finally {
      setGuardBusy(false);
    }
  }, [guardBusy, router]);

  const protect = useCallback(
    async (projectDir: string) => {
      if (busyProject !== null) {
        return;
      }

      setBusyProject(projectDir);
      setFeedback(null);

      try {
        const response = await fetch("/api/project/action", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ projectDir, action: "protect", offline: false }),
        });
        const payload = (await response.json()) as ActionResponse;

        if (!response.ok || payload.steps === undefined) {
          const raw = payload.error ?? `Protection failed with HTTP ${response.status}.`;

          setFeedback({ path: projectDir, text: formatFriendlyActionError(raw), tone: "block" });
          return;
        }

        setFeedback(
          payload.overallBlocked === true
            ? {
                path: projectDir,
                text: "Protection is set up, but a check found a risk — open App Packages to see it.",
                tone: "warn",
              }
            : {
                path: projectDir,
                text: "Protection refreshed: packages checked, passwords scanned, and the safety hook updated.",
                tone: "pass",
              },
        );
        router.refresh();
      } catch {
        setFeedback({
          path: projectDir,
          text: "The dashboard could not reach the local project API.",
          tone: "block",
        });
      } finally {
        setBusyProject(null);
      }
    },
    [busyProject, router],
  );

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <header className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-primary sm:text-3xl">
          Project Status
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">
          Every project on this machine, with a straight answer to one question: are you still
          protected, or do you need to run Protect My Project again?
        </p>
      </header>

      <section
        aria-label="System-Wide Terminal Protection"
        className="min-w-0 rounded-lg border border-subtle bg-surface"
      >
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold tracking-wide text-primary">
                Automatic protection in every terminal
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
                SlopGuard checks package names before <code className="font-mono">npm install</code>{" "}
                runs, so a fake package is stopped before anything downloads. Turn it on once and
                every Git Bash and PowerShell window on this PC is covered.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void turnOnGuard();
              }}
              disabled={guardBusy}
              aria-busy={guardBusy}
              className={`shrink-0 ${SECONDARY_BUTTON_CLASS}`}
            >
              {guardBusy
                ? "Turning on…"
                : guard.installed
                  ? "Refresh Terminal Auto-Guard"
                  : "Turn On Terminal Auto-Guard"}
            </button>
          </div>

          <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 rounded-md border border-subtle px-3 py-2">
              <dt className="text-xs uppercase tracking-wider text-muted">Git Bash</dt>
              <dd
                style={toneTextStyle(guard.gitBashConfigured ? "pass" : "warn")}
                className="mt-1 text-sm"
              >
                {guardOnOff(guard.gitBashConfigured)}
              </dd>
            </div>
            <div className="min-w-0 rounded-md border border-subtle px-3 py-2">
              <dt className="text-xs uppercase tracking-wider text-muted">PowerShell</dt>
              <dd
                style={toneTextStyle(guard.powerShellConfigured ? "pass" : "warn")}
                className="mt-1 text-sm"
              >
                {guardOnOff(guard.powerShellConfigured)}
              </dd>
            </div>
          </dl>

          {guardMessage !== null ? (
            <p role="status" className="mt-3 break-words text-sm leading-relaxed text-secondary">
              {guardMessage}
            </p>
          ) : null}
        </div>
      </section>

      <section aria-label="Project-by-Project Protection" className="min-w-0">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-primary">
            Project-by-project protection
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-secondary">
            One card per folder. Green means nothing to do; amber means a quick refresh; red means
            this folder has not been protected yet.
          </p>
        </div>

        {status.projects.length === 0 ? (
          <p className="mt-4 text-sm leading-relaxed text-secondary">
            No nearby project folders were found. Open Overview and use{" "}
            <span className="text-primary">Choose Folder…</span> to protect one.
          </p>
        ) : (
          <ul className="mt-4 flex min-w-0 flex-col gap-4">
            {status.projects.map((project) => {
              const rows = checklistRows(project);
              const busy = busyProject === project.path;
              const message = feedback?.path === project.path ? feedback : null;

              return (
                <li key={project.path} className="min-w-0">
                  <article
                    aria-label={`Protection status for ${project.name}`}
                    className="min-w-0 rounded-lg border border-subtle bg-surface"
                  >
                    <header className="flex min-w-0 flex-col gap-2 border-b border-subtle px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-primary">
                          {project.name}
                        </h3>
                        <p className="mt-0.5 break-all font-mono text-xs text-muted">
                          {project.path}
                        </p>
                      </div>
                      <span
                        style={toneBadgeStyle(LEVEL_TONE[project.protectionLevel])}
                        className="inline-flex shrink-0 items-center self-start rounded-full border px-2.5 py-1 text-xs font-medium"
                      >
                        {project.statusHeadline}
                      </span>
                    </header>

                    <div className="flex min-w-0 flex-col gap-4 px-4 py-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary">
                          Do I need to run Protect My Project again?
                        </p>
                        <p
                          style={toneTextStyle(project.rerunAdvice.needed ? "warn" : "pass")}
                          className="mt-1 text-sm leading-relaxed"
                        >
                          {project.rerunAdvice.answer}
                        </p>
                        {project.rerunAdvice.reasons.length > 0 ? (
                          <ul className="mt-2 flex min-w-0 flex-col gap-1 text-xs leading-relaxed text-secondary">
                            {project.rerunAdvice.reasons.map((reason) => (
                              <li key={reason} className="flex min-w-0 gap-2">
                                <span aria-hidden="true" className="text-muted">
                                  •
                                </span>
                                <span className="min-w-0 break-words">{reason}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>

                      <dl className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                        {rows.map((row) => (
                          <div
                            key={row.label}
                            className="min-w-0 rounded-md border border-subtle px-3 py-2"
                          >
                            <dt className="text-xs uppercase tracking-wider text-muted">
                              {row.label}
                            </dt>
                            <dd
                              style={toneTextStyle(row.tone)}
                              className="mt-1 break-words text-sm leading-relaxed"
                            >
                              {row.value}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <div className="flex min-w-0 flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            void protect(project.path);
                          }}
                          disabled={busyProject !== null}
                          aria-busy={busy}
                          className={PRIMARY_BUTTON_CLASS}
                        >
                          {busy
                            ? "Protecting…"
                            : project.protectionLevel === "NEEDS_REFRESH"
                              ? "Refresh Protection"
                              : "Protect Now"}
                        </button>
                        {message !== null ? (
                          <p
                            role="status"
                            style={toneTextStyle(message.tone)}
                            className="min-w-0 break-words text-sm leading-relaxed"
                          >
                            {message.text}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
