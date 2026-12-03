"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type {
  DiscoveredProject,
  ProjectActionName,
  ProjectActionStep,
} from "@/types/slopguard";

interface DiscoverResponse {
  projects?: DiscoveredProject[];
  error?: string;
}

interface BrowseResponse {
  selectedPath?: string | null;
  cancelled?: boolean;
  error?: string;
}

interface ActionResponse {
  projectName?: string;
  projectDir?: string;
  steps?: ProjectActionStep[];
  overallBlocked?: boolean;
  error?: string;
}

type BannerTone = "pass" | "block" | "info";

interface Banner {
  tone: BannerTone;
  message: string;
}

const PROTECT_ACTION: ProjectActionName = "protect";

const SECONDARY_ACTIONS: readonly ProjectActionName[] = [
  "audit",
  "scan-staged",
  "install-hook",
];

const ACTION_LABELS: Record<ProjectActionName, string> = {
  protect: "Use for This Project",
  audit: "Audit Dependencies",
  "scan-staged": "Scan Staged Secrets",
  "install-hook": "Install Git Hook",
};

const BANNER_CLASS: Record<BannerTone, string> = {
  pass: "border-pass text-pass",
  block: "border-block text-block",
  info: "border-strong text-info",
};

const STATUS_CLASS: Record<ProjectActionStep["status"], string> = {
  completed: "text-pass",
  blocked: "text-block",
  skipped: "text-muted",
};

const PRIMARY_BUTTON_CLASS =
  "rounded-md border border-accent bg-elevated px-3 py-1.5 text-sm text-accent hover:bg-surface disabled:opacity-60";

const SECONDARY_BUTTON_CLASS =
  "rounded-md border border-strong px-3 py-1.5 text-sm text-primary hover:bg-elevated disabled:opacity-60";

const PROJECT_PARAM = "projectDir";

function projectFacts(project: DiscoveredProject): string {
  const facts = [
    project.hasPackageJson ? "package.json" : null,
    project.hasGitRepo ? "Git" : null,
    project.hookInstalled ? "Hook Active" : project.hasGitRepo ? "Unprotected" : null,
  ];

  return facts.filter((fact) => fact !== null).join(" · ");
}

export function ProjectLauncher() {
  const router = useRouter();
  const [projects, setProjects] = useState<DiscoveredProject[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [offline, setOffline] = useState(true);
  const [busy, setBusy] = useState<ProjectActionName | null>(null);
  const [steps, setSteps] = useState<ProjectActionStep[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch("/api/project/discover");
        const payload = (await response.json()) as DiscoverResponse;

        if (!active) {
          return;
        }

        if (!response.ok) {
          setBanner({
            tone: "block",
            message: payload.error ?? `Discovery failed with HTTP ${response.status}.`,
          });
          return;
        }

        setProjects(payload.projects ?? []);

        // Read inside the async continuation, not the effect body, so the
        // preselection cannot cause a cascading render on mount.
        const search = new URLSearchParams(window.location.search);
        const preselected = search.get(PROJECT_PARAM);

        if (preselected !== null && preselected.length > 0) {
          setSelected(preselected);
        }
      } catch {
        if (!active) {
          return;
        }

        setBanner({
          tone: "block",
          message: "The dashboard could not discover local projects.",
        });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const chooseFolder = useCallback(async () => {
    if (busy !== null) {
      return;
    }

    setBanner(null);

    try {
      const response = await fetch("/api/project/browse", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const payload = (await response.json()) as BrowseResponse;

      if (!response.ok) {
        setBanner({
          tone: "block",
          message: payload.error ?? `The folder picker failed with HTTP ${response.status}.`,
        });
        return;
      }

      const selectedPath = payload.selectedPath ?? null;

      if (payload.cancelled === true || selectedPath === null) {
        setBanner({ tone: "info", message: "No folder was selected." });
        return;
      }

      setSelected(selectedPath);
      setSteps([]);
      setBanner({ tone: "info", message: `Selected ${selectedPath}` });
    } catch {
      setBanner({ tone: "block", message: "The dashboard could not open the folder picker." });
    }
  }, [busy]);

  const run = useCallback(
    async (action: ProjectActionName) => {
      if (selected === null || busy !== null) {
        return;
      }

      setBusy(action);
      setSteps([]);
      setBanner(null);

      try {
        const response = await fetch("/api/project/action", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ projectDir: selected, action, offline }),
        });
        const payload = (await response.json()) as ActionResponse;

        if (!response.ok || payload.steps === undefined) {
          setBanner({
            tone: "block",
            message: payload.error ?? `The action failed with HTTP ${response.status}.`,
          });
          return;
        }

        setSteps(payload.steps);
        setBanner({
          tone: payload.overallBlocked === true ? "block" : "pass",
          message:
            payload.overallBlocked === true
              ? `${payload.projectName ?? selected} is blocked; see the steps below.`
              : `${payload.projectName ?? selected}: ${ACTION_LABELS[action]} complete.`,
        });
        router.refresh();
      } catch {
        setBanner({ tone: "block", message: "The dashboard could not reach the local project API." });
      } finally {
        setBusy(null);
      }
    },
    [busy, offline, router, selected],
  );

  const disabled = busy !== null || selected === null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <button
          type="button"
          onClick={() => {
            void chooseFolder();
          }}
          disabled={busy !== null}
          className={SECONDARY_BUTTON_CLASS}
        >
          Choose Folder…
        </button>
        <label className="flex min-w-0 items-center gap-2 text-xs text-secondary">
          <input
            type="checkbox"
            checked={!offline}
            onChange={(event) => setOffline(!event.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
          />
          Live npm registry (unchecked uses the deterministic offline corpus)
        </label>
      </div>

      <p className="min-w-0 break-all font-mono text-xs text-secondary">
        {selected ?? "No folder selected yet."}
      </p>

      {projects.length > 0 ? (
        <ul className="flex min-w-0 flex-wrap gap-2">
          {projects.map((project) => {
            const isSelected = selected === project.path;

            return (
              <li key={project.path} className="min-w-0 max-w-full">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelected(project.path);
                    setSteps([]);
                    setBanner(null);
                  }}
                  title={project.path}
                  className={`min-w-0 max-w-full rounded-full border px-3 py-1 text-left text-xs ${
                    isSelected
                      ? "border-accent text-accent"
                      : "border-subtle text-secondary hover:bg-elevated"
                  }`}
                >
                  <span className="break-all font-mono text-primary">{project.name}</span>
                  <span className="ml-2 whitespace-nowrap text-[10px] uppercase tracking-wider text-muted">
                    {projectFacts(project)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-xs leading-relaxed text-muted">
          No sibling projects were discovered. Use <span className="text-secondary">Choose Folder…</span>{" "}
          to pick one with the native Windows picker.
        </p>
      )}

      <div className="flex min-w-0 flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            void run(PROTECT_ACTION);
          }}
          disabled={disabled}
          aria-busy={busy === PROTECT_ACTION}
          className={PRIMARY_BUTTON_CLASS}
        >
          {busy === PROTECT_ACTION ? "Protecting…" : ACTION_LABELS[PROTECT_ACTION]}
        </button>

        <div className="flex min-w-0 flex-wrap gap-2">
          {SECONDARY_ACTIONS.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => {
                void run(action);
              }}
              disabled={disabled}
              aria-busy={busy === action}
              className={SECONDARY_BUTTON_CLASS}
            >
              {busy === action ? "Running…" : ACTION_LABELS[action]}
            </button>
          ))}
        </div>
      </div>

      {banner !== null ? (
        <p
          role={banner.tone === "block" ? "alert" : "status"}
          className={`min-w-0 break-words rounded-md border px-3 py-2 text-sm leading-relaxed ${BANNER_CLASS[banner.tone]}`}
        >
          {banner.message}
        </p>
      ) : null}

      {steps.length > 0 ? (
        <ol className="flex min-w-0 flex-col gap-2 text-sm text-secondary">
          {steps.map((step) => (
            <li key={step.action} className="min-w-0 break-words">
              <span className={`font-mono text-xs uppercase tracking-wider ${STATUS_CLASS[step.status]}`}>
                {step.status}
              </span>{" "}
              <span className="text-primary">{ACTION_LABELS[step.action]}</span> — {step.detail}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
