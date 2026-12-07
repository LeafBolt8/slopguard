/**
 * The command centre's one source of truth for module state.
 *
 * Every card on the home screen and every shield page reads a `ModuleStatus`
 * built here, so the five permitted state words come from `MODULE_STATE_LABELS`
 * and a component cannot invent a sixth. Evidence is read, never assumed: a
 * module with no recorded scan is `not_checked_yet`, a stale scan is treated as
 * missing, and a blocking finding is `action_needed`.
 */

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  ALL_GUARD_MODULES,
  MODULE_OPERATIONAL_STATES,
  MODULE_PLAIN_METADATA,
  type GuardModuleId,
  type ModuleOperationalState,
  type ModuleStatus,
  type RuntimeStateFile,
} from "@/lib/core/contracts";
import { getWonderGuardHomeDir } from "@/lib/core/store";
import { executeProjectAction } from "@/lib/project/project-actions";
import { readAuditStore } from "@/lib/store/audit-store";
import { PACKAGE_ROOT } from "@/lib/ui/ui-server";

/** Evidence older than this is treated as missing, not as a clean bill of health. */
export const MODULE_FRESHNESS_WINDOW_MS = 24 * 60 * 60 * 1000;

export const RUNTIME_STATE_FILENAME = "runtime-state.json";

export const MODULE_STATUS_FALLBACK_SUMMARY =
  "This shield has not been switched on yet. Nothing has been checked.";

/** Plain sentences per state for a module whose engine has not shipped. */
const WAITING_SUMMARY = (title: string): string =>
  `${title} has not been checked yet, because this shield is not switched on.`;

const WAITING_HINT = (title: string): string =>
  `${title} arrives in a later update. Nothing is checking it right now.`;

const RUNTIME_SUMMARY: Readonly<Record<ModuleOperationalState, string>> = Object.freeze({
  watching_live: "This shield is running and watching for changes.",
  ready_to_check: "This shield is ready to run when you ask it to.",
  action_needed: "Something this shield found needs your decision.",
  needs_setup: "This shield needs one thing set up before it can run.",
  not_checked_yet: MODULE_STATUS_FALLBACK_SUMMARY,
});

const RUNTIME_HINT: Readonly<Record<ModuleOperationalState, string | null>> = Object.freeze({
  watching_live: null,
  ready_to_check: null,
  action_needed: "Open this shield to review what it found.",
  needs_setup: "Open this shield to finish setting it up.",
  not_checked_yet: null,
});

const SLOP_SUMMARIES = Object.freeze({
  never: "The packages in this project have not been checked yet.",
  blocked: "A package or a saved change needs your decision before it is safe to use.",
  fresh: "Your last check found nothing risky in this project's packages.",
  stale: "Your last check found nothing risky, but the evidence is out of date.",
  empty: "There is no package list in this folder to check yet.",
} as const);

const SLOP_HINTS = Object.freeze({
  never: "Run one check to score every package in this project.",
  blocked: "Open Apps & Code to review what was blocked.",
  fresh: "Check again after you add or change packages.",
  stale: "Run a fresh check to bring this shield up to date.",
  empty: "Open a project folder that has a package.json file.",
} as const);

export interface ModuleStatusOptions {
  /** Store root override; tests pass a temporary folder. */
  readonly homeDir?: string;
  /** Project whose `slop` evidence is read; defaults to this repository. */
  readonly projectDir?: string;
  /** Injected clock so freshness is deterministic in tests. */
  readonly now?: Date;
}

export class UnknownModuleError extends Error {
  public constructor(moduleId: string) {
    super(`"${moduleId}" is not one of the five shields`);
    this.name = "UnknownModuleError";
  }
}

function isGuardModuleId(value: string): value is GuardModuleId {
  return (ALL_GUARD_MODULES as readonly string[]).includes(value);
}

function isOperationalState(value: unknown): value is ModuleOperationalState {
  return (
    typeof value === "string" &&
    (MODULE_OPERATIONAL_STATES as readonly string[]).includes(value)
  );
}

function readRuntimeState(homeDir: string): RuntimeStateFile | null {
  try {
    const raw = readFileSync(join(homeDir, RUNTIME_STATE_FILENAME), "utf8");
    const parsed = JSON.parse(raw) as unknown;

    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    return parsed as RuntimeStateFile;
  } catch {
    return null;
  }
}

function runtimeStateFor(
  runtime: RuntimeStateFile | null,
  moduleId: GuardModuleId,
): ModuleOperationalState | null {
  if (runtime === null) {
    return null;
  }

  const states = runtime.moduleStates;

  if (typeof states !== "object" || states === null) {
    return null;
  }

  const state: unknown = (states as Record<string, unknown>)[moduleId];

  return isOperationalState(state) ? state : null;
}

function latestEvidenceAt(records: readonly { scannedAt: string }[]): string | null {
  let latest: number | null = null;

  for (const record of records) {
    const parsed = Date.parse(record.scannedAt);

    if (!Number.isFinite(parsed)) {
      continue;
    }

    latest = latest === null ? parsed : Math.max(latest, parsed);
  }

  return latest === null ? null : new Date(latest).toISOString();
}

interface SlopEvidence {
  state: ModuleOperationalState;
  lastCheckedAt: string | null;
  summary: string;
  hint: string | null;
}

function describeSlop(projectDir: string, now: Date): SlopEvidence {
  if (!existsSync(join(projectDir, "package.json"))) {
    return {
      state: "needs_setup",
      lastCheckedAt: null,
      summary: SLOP_SUMMARIES.empty,
      hint: SLOP_HINTS.empty,
    };
  }

  const store = readAuditStore(projectDir, now);
  const lastCheckedAt = latestEvidenceAt([...store.supplyChainScans, ...store.secretScans]);

  if (lastCheckedAt === null) {
    return {
      state: "not_checked_yet",
      lastCheckedAt: null,
      summary: SLOP_SUMMARIES.never,
      hint: SLOP_HINTS.never,
    };
  }

  const blocked =
    store.supplyChainScans.some((scan) => scan.blocked) ||
    store.secretScans.some((scan) => scan.blocked);

  if (blocked) {
    return {
      state: "action_needed",
      lastCheckedAt,
      summary: SLOP_SUMMARIES.blocked,
      hint: SLOP_HINTS.blocked,
    };
  }

  const age = now.getTime() - Date.parse(lastCheckedAt);

  if (!Number.isFinite(age) || age > MODULE_FRESHNESS_WINDOW_MS) {
    return {
      state: "not_checked_yet",
      lastCheckedAt,
      summary: SLOP_SUMMARIES.stale,
      hint: SLOP_HINTS.stale,
    };
  }

  return {
    state: "ready_to_check",
    lastCheckedAt,
    summary: SLOP_SUMMARIES.fresh,
    hint: SLOP_HINTS.fresh,
  };
}

function baseStatus(
  moduleId: GuardModuleId,
  state: ModuleOperationalState,
  overrides: {
    lastCheckedAt?: string | null;
    heartbeatAt?: string | null;
    plainSummary: string;
    setupHint: string | null;
  },
): ModuleStatus {
  return {
    module: moduleId,
    state,
    lastCheckedAt: overrides.lastCheckedAt ?? null,
    heartbeatAt: overrides.heartbeatAt ?? null,
    freshnessWindowMs: MODULE_FRESHNESS_WINDOW_MS,
    plainSummary: overrides.plainSummary,
    setupHint: overrides.setupHint,
  };
}

/**
 * All five shields in canonical order, each with truthful evidence.
 *
 * `slop` is the only module with a working engine in this build; the other four
 * report `not_checked_yet` unless a running launcher recorded a state in
 * `runtime-state.json`.
 */
export async function getAllModuleStatuses(
  options: ModuleStatusOptions = {},
): Promise<ModuleStatus[]> {
  const now = options.now ?? new Date();
  const homeDir = resolve(options.homeDir ?? getWonderGuardHomeDir());
  const projectDir = resolve(options.projectDir ?? PACKAGE_ROOT);
  const runtime = readRuntimeState(homeDir);
  const slop = describeSlop(projectDir, now);

  return ALL_GUARD_MODULES.map((moduleId) => {
    const recorded = runtimeStateFor(runtime, moduleId);

    if (moduleId === "slop") {
      return baseStatus(moduleId, slop.state, {
        lastCheckedAt: slop.lastCheckedAt,
        heartbeatAt: runtime?.heartbeatAt ?? null,
        plainSummary: slop.summary,
        setupHint: slop.hint,
      });
    }

    if (recorded !== null && recorded !== "not_checked_yet") {
      return baseStatus(moduleId, recorded, {
        heartbeatAt: runtime?.heartbeatAt ?? null,
        plainSummary: RUNTIME_SUMMARY[recorded],
        setupHint: RUNTIME_HINT[recorded],
      });
    }

    const title = MODULE_PLAIN_METADATA[moduleId].title;

    return baseStatus(moduleId, "not_checked_yet", {
      heartbeatAt: runtime?.heartbeatAt ?? null,
      plainSummary: WAITING_SUMMARY(title),
      setupHint: WAITING_HINT(title),
    });
  });
}

export async function getModuleStatus(
  moduleId: GuardModuleId,
  options: ModuleStatusOptions = {},
): Promise<ModuleStatus> {
  const statuses = await getAllModuleStatuses(options);
  const status = statuses.find((entry) => entry.module === moduleId);

  if (status === undefined) {
    throw new UnknownModuleError(moduleId);
  }

  return status;
}

/**
 * Run one shield's check and return its status afterwards.
 *
 * `slop` performs a real offline audit of the project and records it; the four
 * Wave 2 shields answer with their current status until their engines ship.
 * An unknown id is a caller error and never a silent default.
 */
export async function runModuleQuickCheck(
  moduleId: string,
  options: ModuleStatusOptions = {},
): Promise<ModuleStatus> {
  if (!isGuardModuleId(moduleId)) {
    throw new UnknownModuleError(moduleId);
  }

  const projectDir = resolve(options.projectDir ?? PACKAGE_ROOT);

  if (moduleId === "slop") {
    await executeProjectAction({
      projectDir,
      action: "audit",
      offline: true,
      centralRoot: projectDir,
    });
  }

  const statuses = await getAllModuleStatuses({ ...options, projectDir });
  const status = statuses.find((entry) => entry.module === moduleId);

  if (status === undefined) {
    throw new UnknownModuleError(moduleId);
  }

  return status;
}

/** The home screen's one recommended action, derived from the five states. */
export function nextRecommendedAction(statuses: readonly ModuleStatus[]): {
  title: string;
  body: string;
  href: string;
  label: string;
} {
  const blocked = statuses.find((status) => status.state === "action_needed");

  if (blocked !== undefined) {
    const metadata = MODULE_PLAIN_METADATA[blocked.module];

    return {
      title: "One shield needs a decision",
      body: `${metadata.title} found something that needs your call before it can be marked safe.`,
      href: moduleHref(blocked.module),
      label: `Review ${metadata.title}`,
    };
  }

  const unconfigured = statuses.find((status) => status.state === "needs_setup");

  if (unconfigured !== undefined) {
    const metadata = MODULE_PLAIN_METADATA[unconfigured.module];

    return {
      title: "One shield needs a quick setup step",
      body: `${metadata.title} cannot run until that one thing is in place.`,
      href: moduleHref(unconfigured.module),
      label: `Open ${metadata.title}`,
    };
  }

  const unchecked = statuses.find((status) => status.state === "not_checked_yet");
  const target = unchecked ?? statuses[0];

  if (target === undefined) {
    return {
      title: "Nothing needs your attention right now",
      body: "Every shield has a recent, clean answer.",
      href: "/apps",
      label: "Open Apps & Code",
    };
  }

  const metadata = MODULE_PLAIN_METADATA[target.module];

  return {
    title: "Start with one check",
    body: `${metadata.title} has no recent answer. One check takes a few seconds and runs on this computer.`,
    href: moduleHref(target.module),
    label: `Open ${metadata.title}`,
  };
}

export function moduleHref(moduleId: GuardModuleId): string {
  const hrefs: Readonly<Record<GuardModuleId, string>> = Object.freeze({
    slop: "/apps",
    clip: "/paste",
    host: "/pc",
    drop: "/downloads",
    mail: "/email",
  });

  return hrefs[moduleId];
}
