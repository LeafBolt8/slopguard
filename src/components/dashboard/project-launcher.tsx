"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { formatFriendlyActionError } from "@/lib/project/project-errors";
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

interface PlainResult {
  tone: BannerTone;
  title: string;
  detail: string;
  technical?: string;
}

interface ShellGuardStatusResponse {
  installed?: boolean;
  bashInstalled?: boolean;
  error?: string;
}

const PROTECT_ACTION: ProjectActionName = "protect";

const SECONDARY_ACTIONS: readonly ProjectActionName[] = [
  "audit",
  "scan-staged",
  "install-hook",
];

const ACTION_LABELS: Record<ProjectActionName, string> = {
  protect: "Protect My Project",
  audit: "Check App Packages Only",
  "scan-staged": "Check for Leaked Passwords Only",
  "install-hook": "Turn On Auto-Guard Only",
};

const CLEAN_TITLE = "All Clear — Your Project Is Protected";
const RISK_TITLE = "Hold On — SlopGuard Found Something Risky";
const ERROR_TITLE = "Couldn't Finish Check";

const PASS_DETAIL: Record<ProjectActionName, string> = {
  protect:
    "Your app packages were checked, your saved files were checked for leaked passwords, automatic protection is now on, and AI-agent rules (AGENTS.md) plus commit-time package auditing were set up for you.",
  audit: "Every app package your project uses was checked against the real npm catalogue.",
  "scan-staged": "Your saved files were checked for leaked passwords and API keys.",
  "install-hook": "Automatic protection is on: every future save and commit is checked for you.",
};

/** Spoken in everyday language: what SlopGuard protects a vibe-coder from. */
const GUIDE_BULLETS = [
  {
    title: "Checks AI-suggested add-ons before you get hacked",
    body: "AI tools sometimes invent fake package names that attackers hijack. SlopGuard checks every package your project uses against the real npm catalogue.",
  },
  {
    title: "Stops accidental password & API key leaks",
    body: "Checks your saved changes for secret keys or .env password files before they can ever be uploaded to GitHub.",
  },
  {
    title: "Turns on automatic protection",
    body: "Installs a silent safety check inside your project folder, so every future save and commit is checked automatically.",
  },
] as const;

const BANNER_CLASS: Record<BannerTone, string> = {
  pass: "border-pass text-pass",
  block: "border-block text-block",
  info: "border-strong text-info",
};

const RESULT_CARD_CLASS: Record<BannerTone, string> = {
  pass: "border-pass",
  block: "border-block",
  info: "border-strong",
};

const RESULT_TITLE_CLASS: Record<BannerTone, string> = {
  pass: "text-pass",
  block: "text-block",
  info: "text-info",
};

const STATUS_CLASS: Record<ProjectActionStep["status"], string> = {
  completed: "text-pass",
  blocked: "text-block",
  skipped: "text-muted",
};

const PLACEHOLDER_CLASS =
  "rounded-md border border-subtle bg-surface px-4 py-4 text-sm leading-relaxed text-secondary";

const STEP_CLASS =
  "flex min-w-0 flex-col gap-3 rounded-lg border border-subtle bg-surface px-4 py-4";

const STEP_BADGE_CLASS =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-accent font-mono text-xs text-accent";

const STEP_TITLE_CLASS = "min-w-0 text-sm font-semibold tracking-wide text-primary";

const PRIMARY_BUTTON_CLASS =
  "rounded-md border border-accent bg-elevated px-3 py-1.5 text-sm text-accent hover:bg-surface disabled:opacity-60";

const SECONDARY_BUTTON_CLASS =
  "rounded-md border border-strong px-3 py-1.5 text-sm text-primary hover:bg-elevated disabled:opacity-60";

const PROJECT_PARAM = "projectDir";
const DETAILS_SUMMARY = "Or run one step at a time";

function projectFacts(project: DiscoveredProject): string {
  const facts = [
    project.hasPackageJson ? "Has App Packages" : null,
    project.hasGitRepo ? "Git Ready" : null,
    project.hookInstalled
      ? "Auto-Guard On"
      : project.hasGitRepo
        ? "Not Protected Yet"
        : null,
  ];

  return facts.filter((fact) => fact !== null).join(" · ");
}

function StepTitle({ number, title }: { number: number; title: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className={STEP_BADGE_CLASS} aria-hidden="true">
        {number}
      </span>
      <h3 className={STEP_TITLE_CLASS}>
        Step {number} — {title}
      </h3>
    </div>
  );
}

function describeBlockedSteps(steps: readonly ProjectActionStep[]): string {
  const blocked = steps.filter((step) => step.status === "blocked");
  const registryProblem = blocked.some((step) =>
    step.detail.toLowerCase().includes("registry"),
  );

  if (registryProblem) {
    return "Couldn't reach the npm website. Check your internet connection, or untick “Check real npm website (Live)” and try again.";
  }

  return `${blocked.length} of ${steps.length} step(s) found a risk — check the Technical Security Telemetry below to see which one.`;
}

export function ProjectLauncher() {
  const router = useRouter();
  const [projects, setProjects] = useState<DiscoveredProject[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [useLiveRegistry, setUseLiveRegistry] = useState(true);
  const [busy, setBusy] = useState<ProjectActionName | null>(null);
  const [steps, setSteps] = useState<ProjectActionStep[]>([]);
  const [result, setResult] = useState<PlainResult | null>(null);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [terminalGuard, setTerminalGuard] = useState<ShellGuardStatusResponse | null>(null);
  const [terminalGuardBusy, setTerminalGuardBusy] = useState(false);
  const [terminalGuardBanner, setTerminalGuardBanner] = useState<Banner | null>(null);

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
          message: "The dashboard could not look for local projects.",
        });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const response = await fetch("/api/project/shell-guard", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "status" }),
        });
        const payload = (await response.json()) as ShellGuardStatusResponse;

        if (!active) {
          return;
        }

        setTerminalGuard(response.ok ? payload : { installed: false });
      } catch {
        if (active) {
          setTerminalGuard({ installed: false });
        }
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
        setBanner({ tone: "info", message: "No folder was picked." });
        return;
      }

      setSelected(selectedPath);
      setSteps([]);
      setResult(null);
      setBanner({ tone: "info", message: `Picked ${selectedPath}` });
    } catch {
      setBanner({ tone: "block", message: "The dashboard could not open the folder picker." });
    }
  }, [busy]);

  const turnOnTerminalGuard = useCallback(async () => {
    if (terminalGuardBusy) {
      return;
    }

    setTerminalGuardBusy(true);
    setTerminalGuardBanner(null);

    try {
      const response = await fetch("/api/project/shell-guard", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "install" }),
      });
      const payload = (await response.json()) as ShellGuardStatusResponse;

      if (!response.ok) {
        setTerminalGuardBanner({
          tone: "block",
          message: payload.error ?? `Turning on auto-guard failed with HTTP ${response.status}.`,
        });
        return;
      }

      setTerminalGuard(payload);
      setTerminalGuardBanner({
        tone: "pass",
        message: "Automatic terminal protection is on: future npm installs are checked for you.",
      });
    } catch {
      setTerminalGuardBanner({
        tone: "block",
        message: "The dashboard could not turn on terminal protection.",
      });
    } finally {
      setTerminalGuardBusy(false);
    }
  }, [terminalGuardBusy]);

  const run = useCallback(
    async (action: ProjectActionName) => {
      if (selected === null || busy !== null) {
        return;
      }

      setBusy(action);
      setSteps([]);
      setResult(null);
      setBanner(null);

      try {
        const response = await fetch("/api/project/action", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            projectDir: selected,
            action,
            offline: !useLiveRegistry,
          }),
        });
        const payload = (await response.json()) as ActionResponse;

        if (!response.ok || payload.steps === undefined) {
          const rawMessage = payload.error ?? `The check failed with HTTP ${response.status}.`;

          setResult({
            tone: "block",
            title: ERROR_TITLE,
            detail: formatFriendlyActionError(rawMessage),
            technical: rawMessage,
          });
          return;
        }

        setSteps(payload.steps);
        setResult(
          payload.overallBlocked === true
            ? {
                tone: "block",
                title: RISK_TITLE,
                detail: describeBlockedSteps(payload.steps),
              }
            : { tone: "pass", title: CLEAN_TITLE, detail: PASS_DETAIL[action] },
        );
        router.refresh();
      } catch {
        setResult({
          tone: "block",
          title: ERROR_TITLE,
          detail:
            "The dashboard could not reach the local project API. Make sure SlopGuard is still running, then try again.",
        });
      } finally {
        setBusy(null);
      }
    },
    [busy, router, selected, useLiveRegistry],
  );

  const disabled = busy !== null || selected === null;
  const busyProtect = busy === PROTECT_ACTION;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="min-w-0 rounded-lg border border-subtle bg-elevated px-4 py-4">
        <h3 className="text-sm font-semibold tracking-wide text-primary">
          What SlopGuard Does for Your Project
        </h3>
        <ul className="mt-3 flex flex-col gap-3">
          {GUIDE_BULLETS.map((bullet) => (
            <li key={bullet.title} className="min-w-0 text-sm leading-relaxed">
              <p className="text-primary">{bullet.title}</p>
              <p className="mt-1 text-secondary">{bullet.body}</p>
            </li>
          ))}
        </ul>
      </div>

      <section aria-label="Step 1 — Pick your project folder" className={STEP_CLASS}>
        <StepTitle number={1} title="Pick Your Project Folder" />
        <p className="text-xs leading-relaxed text-muted">
          No coding knowledge needed: pick the folder where your app lives.
        </p>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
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
        </div>

        <p className="min-w-0 break-all font-mono text-xs text-secondary">
          {selected ?? "No folder picked yet — click Choose Folder… or a project below."}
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
                      setResult(null);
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
            No nearby projects were found. Use <span className="text-secondary">Choose Folder…</span>{" "}
            to pick one with the native Windows picker.
          </p>
        )}

        {banner !== null ? (
          <p
            role={banner.tone === "block" ? "alert" : "status"}
            className={`min-w-0 break-words rounded-md border px-3 py-2 text-sm leading-relaxed ${BANNER_CLASS[banner.tone]}`}
          >
            {banner.message}
          </p>
        ) : null}
      </section>

      <section aria-label="Step 2 — Run 1-click protection" className={STEP_CLASS}>
        <StepTitle number={2} title="Run 1-Click Protection" />

        <button
          type="button"
          onClick={() => {
            void run(PROTECT_ACTION);
          }}
          disabled={disabled}
          aria-busy={busyProtect}
          className={PRIMARY_BUTTON_CLASS}
        >
          {busyProtect ? "Checking your project…" : ACTION_LABELS[PROTECT_ACTION]}
        </button>

        <label className="flex min-w-0 items-center gap-2 text-xs text-secondary">
          <input
            type="checkbox"
            checked={useLiveRegistry}
            onChange={(event) => setUseLiveRegistry(event.target.checked)}
            className="h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
          />
          Check real npm website (Live)
        </label>

        <p className="text-xs leading-relaxed text-muted">
          Recommended: checks the real npm website. Uncheck only if you are offline.
        </p>

        <section
          aria-label="Automatic Terminal Protection (Hands-Free)"
          className="flex min-w-0 flex-col gap-2 rounded-md border border-subtle bg-surface px-3 py-3"
        >
          <h3 className="text-sm font-semibold tracking-wide text-primary">
            Automatic Terminal Protection (Hands-Free)
          </h3>
          <p className="text-xs leading-relaxed text-secondary">
            {terminalGuard === null
              ? "Checking whether terminal protection is on…"
              : terminalGuard.installed === true
                ? "Active — blocks bad npm installs automatically, right in your terminal."
                : "Not turned on yet — turn it on once and every terminal on this PC is covered."}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void turnOnTerminalGuard();
              }}
              disabled={terminalGuardBusy || busy !== null}
              aria-busy={terminalGuardBusy}
              className={SECONDARY_BUTTON_CLASS}
            >
              {terminalGuardBusy ? "Turning on…" : "Turn On Terminal Auto-Guard"}
            </button>
          </div>
          {terminalGuardBanner !== null ? (
            <p
              role={terminalGuardBanner.tone === "block" ? "alert" : "status"}
              className={`min-w-0 break-words rounded-md border px-3 py-2 text-sm leading-relaxed ${BANNER_CLASS[terminalGuardBanner.tone]}`}
            >
              {terminalGuardBanner.message}
            </p>
          ) : null}
        </section>

        {selected === null ? (
          <p className="text-xs leading-relaxed text-warn">
            Pick your project folder in Step 1 first.
          </p>
        ) : null}

        <details className="min-w-0 rounded-md border border-subtle px-3 py-2">
          <summary className="cursor-pointer text-xs text-secondary">{DETAILS_SUMMARY}</summary>
          <div className="mt-2 flex min-w-0 flex-wrap gap-2">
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
        </details>
      </section>

      <section aria-label="Step 3 — Your plain-English result" className={STEP_CLASS}>
        <StepTitle number={3} title="Your Plain-English Result" />

        {result === null ? (
          <p className="text-sm leading-relaxed text-secondary">
            Your plain-English result appears here after Step 2.
          </p>
        ) : (
          <div
            role="status"
            className={`min-w-0 rounded-md border bg-elevated px-3 py-2 ${RESULT_CARD_CLASS[result.tone]}`}
          >
            <p className={`text-sm font-semibold ${RESULT_TITLE_CLASS[result.tone]}`}>
              {result.title}
            </p>
            <p className="mt-1 break-words text-sm leading-relaxed text-secondary">
              {result.detail}
            </p>
            {result.technical !== undefined ? (
              <p className="mt-1 break-words font-mono text-xs leading-relaxed text-muted">
                {result.technical}
              </p>
            ) : null}
          </div>
        )}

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

        {steps.length === 0 && result === null ? (
          <p className={`min-w-0 break-words text-sm leading-relaxed text-muted ${PLACEHOLDER_CLASS}`}>
            Nothing has been checked yet on this machine.
          </p>
        ) : null}
      </section>
    </div>
  );
}
