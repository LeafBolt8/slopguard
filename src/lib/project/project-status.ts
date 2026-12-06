/**
 * Per-project protection status.
 *
 * The dashboard can show that a scan ran, but "am I still protected?" is a
 * different question: the commit hook can be missing or stale, the `AGENTS.md`
 * rule can be absent, and `package.json` can have changed since the last scan.
 * This module answers that question once, in plain English, for every local
 * project, and never throws on a missing file.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import {
  MAX_DISCOVERED_PROJECTS,
  PACKAGE_MANIFEST_FILENAME,
  PRE_COMMIT_HOOK_FILENAME,
  PROJECT_AGENT_FILENAME,
  PROJECT_AGENT_GUARD_MARKER_START,
  SLOPGUARD_HOOK_MARKER,
} from "@/lib/constants/security";
import { getShellNpmGuardStatus, type ShellNpmGuardStatus } from "@/lib/project/shell-guard";
import { readAuditStore } from "@/lib/store/audit-store";
import { PACKAGE_ROOT } from "@/lib/ui/ui-server";
import type {
  AuditStore,
  ProjectHookStatus,
  ProjectProtectionLevel,
  ProjectProtectionStatus,
  ProjectRerunAdvice,
  ProjectsProtectionStatus,
  ProjectScanSummary,
  SecretScanRecord,
  SupplyChainScanRecord,
  SystemTerminalGuardStatus,
} from "@/types/slopguard";

const GIT_DIRECTORY_NAME = ".git";
const GIT_HOOKS_DIRECTORY_NAME = "hooks";
const SKIPPED_DIRECTORY_NAMES = [".git", "node_modules"] as const;

/** The hook line Pass 6.3 added; a hook without it is an older generation. */
const PACKAGE_AUDIT_HOOK_MARKER = "audit --manifest package.json";

export const PROTECTED_HEADLINE = "Protected & Up to Date";
export const NEEDS_REFRESH_HEADLINE = "Needs Quick Refresh";
export const UNPROTECTED_HEADLINE = "Not Protected Yet";

const HEADLINE_BY_LEVEL: Record<ProjectProtectionLevel, string> = {
  PROTECTED: PROTECTED_HEADLINE,
  NEEDS_REFRESH: NEEDS_REFRESH_HEADLINE,
  UNPROTECTED: UNPROTECTED_HEADLINE,
};

const REASON_NEEDS_PROTECT = "No automatic protection has been turned on for this folder yet.";
const REASON_NO_HOOK = "No commit safety hook is installed for this folder yet.";
const REASON_NO_GIT =
  "This folder is not a Git repository yet, so commit safety cannot be installed.";
const REASON_OUTDATED_HOOK =
  "Commit safety hook is using an older version — refresh to include package.json checks.";
const REASON_NO_AGENT_GUARD = "Missing the automatic AGENTS.md rule for AI coding tools.";
const REASON_NEVER_SCANNED = "App packages have not been checked in this project yet.";
const REASON_PACKAGE_CHANGED =
  "New packages were added to package.json since your last safety check.";

const RERUN_NOT_NEEDED =
  "No — this folder is fully protected. You do not need to run Protect My Project again.";
const RERUN_NEEDS_REFRESH = "Yes — run Protect My Project again to refresh this folder.";
const RERUN_NEEDS_PROTECT =
  "Yes — run Protect My Project once to turn protection on for this folder.";

export interface ProjectStatusOptions {
  /** Directory whose subfolders are local projects. Defaults to this repo's parent. */
  baseParentDir?: string;
  /** Root of SlopGuard's central audit store. Defaults to this repository. */
  centralRoot?: string;
  /** Injected by unit tests; the real status always reads the user's home. */
  homeDir?: string;
  /** Injected by unit tests; defaults to both Windows PowerShell profiles. */
  psProfilePaths?: readonly string[];
}

/** One job each index card answers; kept pure so the page can render it directly. */
function hookStatusFor(projectDirectory: string): ProjectHookStatus {
  if (!existsSync(join(projectDirectory, GIT_DIRECTORY_NAME))) {
    return "NO_GIT";
  }

  let hook: string;

  try {
    hook = readFileSync(
      join(
        projectDirectory,
        GIT_DIRECTORY_NAME,
        GIT_HOOKS_DIRECTORY_NAME,
        PRE_COMMIT_HOOK_FILENAME,
      ),
      "utf8",
    );
  } catch {
    return "MISSING";
  }

  if (!hook.includes(SLOPGUARD_HOOK_MARKER)) {
    return "OUTDATED";
  }

  return hook.includes(PACKAGE_AUDIT_HOOK_MARKER) ? "UP_TO_DATE" : "OUTDATED";
}

function hasAgentGuard(projectDirectory: string): boolean {
  try {
    return readFileSync(join(projectDirectory, PROJECT_AGENT_FILENAME), "utf8").includes(
      PROJECT_AGENT_GUARD_MARKER_START,
    );
  } catch {
    return false;
  }
}

/**
 * The project's own records plus any identically-keyed records the central
 * store mirrored. The mirror keeps the same record ids, so the merge adds
 * nothing twice and cannot attribute another project's scans to this one.
 */
function mergeScans<T extends { id: string }>(own: readonly T[], mirrored: readonly T[]): T[] {
  const byId = new Map<string, T>();

  for (const record of own) {
    byId.set(record.id, record);
  }

  for (const record of mirrored) {
    if (!byId.has(record.id)) {
      byId.set(record.id, record);
    }
  }

  return [...byId.values()];
}

interface ProjectScans {
  lastScanAt: string | null;
  summary: ProjectScanSummary | null;
}

function latestTimestamp(records: readonly { scannedAt: string }[]): string | null {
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

function describeScans(
  projectDirectory: string,
  centralStore: AuditStore,
): ProjectScans {
  const projectStore = readAuditStore(projectDirectory);
  const supplyChainIds = new Set(projectStore.supplyChainScans.map((scan) => scan.id));
  const secretIds = new Set(projectStore.secretScans.map((scan) => scan.id));

  const supplyChainScans: SupplyChainScanRecord[] = mergeScans(
    projectStore.supplyChainScans,
    centralStore.supplyChainScans.filter((scan) => supplyChainIds.has(scan.id)),
  );
  const secretScans: SecretScanRecord[] = mergeScans(
    projectStore.secretScans,
    centralStore.secretScans.filter((scan) => secretIds.has(scan.id)),
  );

  if (supplyChainScans.length === 0 && secretScans.length === 0) {
    return { lastScanAt: null, summary: null };
  }

  const summary: ProjectScanSummary = {
    totalPackages: supplyChainScans.length,
    blockedPackages: supplyChainScans.filter((scan) => scan.blocked).length,
    highestScore: supplyChainScans.reduce((highest, scan) => Math.max(highest, scan.score), 0),
    secretFindings: secretScans.reduce((total, scan) => total + scan.findings.length, 0),
  };

  return {
    lastScanAt: latestTimestamp([...supplyChainScans, ...secretScans]),
    summary,
  };
}

function packageJsonChangedSinceScan(
  projectDirectory: string,
  hasPackageJson: boolean,
  lastScanAt: string | null,
): boolean {
  if (!hasPackageJson || lastScanAt === null) {
    return false;
  }

  const scannedAt = Date.parse(lastScanAt);

  if (!Number.isFinite(scannedAt)) {
    return false;
  }

  try {
    return statSync(join(projectDirectory, PACKAGE_MANIFEST_FILENAME)).mtimeMs > scannedAt;
  } catch {
    return false;
  }
}

interface ProtectionFacts {
  hookStatus: ProjectHookStatus;
  hasAgentGuard: boolean;
  hasPackageJson: boolean;
  lastScanAt: string | null;
  packageJsonChangedSinceScan: boolean;
}

function protectionLevelOf(facts: ProtectionFacts): ProjectProtectionLevel {
  const packageCheckCurrent =
    !facts.hasPackageJson ||
    (facts.lastScanAt !== null && !facts.packageJsonChangedSinceScan);

  if (facts.hookStatus === "UP_TO_DATE" && facts.hasAgentGuard && packageCheckCurrent) {
    return "PROTECTED";
  }

  const nothingConfigured =
    (facts.hookStatus === "MISSING" || facts.hookStatus === "NO_GIT") &&
    !facts.hasAgentGuard &&
    facts.lastScanAt === null;

  return nothingConfigured ? "UNPROTECTED" : "NEEDS_REFRESH";
}

function buildRerunAdvice(
  level: ProjectProtectionLevel,
  facts: ProtectionFacts,
): ProjectRerunAdvice {
  if (level === "PROTECTED") {
    return { needed: false, answer: RERUN_NOT_NEEDED, reasons: [] };
  }

  const reasons: string[] = [];

  if (level === "UNPROTECTED") {
    reasons.push(REASON_NEEDS_PROTECT);
  }

  if (facts.hookStatus === "NO_GIT") {
    reasons.push(REASON_NO_GIT);
  } else if (facts.hookStatus === "MISSING") {
    reasons.push(REASON_NO_HOOK);
  } else if (facts.hookStatus === "OUTDATED") {
    reasons.push(REASON_OUTDATED_HOOK);
  }

  if (!facts.hasAgentGuard) {
    reasons.push(REASON_NO_AGENT_GUARD);
  }

  if (facts.hasPackageJson && facts.lastScanAt === null) {
    reasons.push(REASON_NEVER_SCANNED);
  }

  if (facts.packageJsonChangedSinceScan) {
    reasons.push(REASON_PACKAGE_CHANGED);
  }

  return {
    needed: true,
    answer: level === "UNPROTECTED" ? RERUN_NEEDS_PROTECT : RERUN_NEEDS_REFRESH,
    reasons,
  };
}

function describeProject(
  projectDirectory: string,
  centralStore: AuditStore,
): ProjectProtectionStatus {
  const projectPackageJson = join(projectDirectory, PACKAGE_MANIFEST_FILENAME);
  const hasPackageJson = existsSync(projectPackageJson);
  const hasGitRepo = existsSync(join(projectDirectory, GIT_DIRECTORY_NAME));
  const hookStatus = hookStatusFor(projectDirectory);
  const agentGuard = hasAgentGuard(projectDirectory);
  const { lastScanAt, summary } = describeScans(projectDirectory, centralStore);
  const packageChanged = packageJsonChangedSinceScan(projectDirectory, hasPackageJson, lastScanAt);

  const facts: ProtectionFacts = {
    hookStatus,
    hasAgentGuard: agentGuard,
    hasPackageJson,
    lastScanAt,
    packageJsonChangedSinceScan: packageChanged,
  };
  const protectionLevel = protectionLevelOf(facts);

  return {
    name: basename(projectDirectory),
    path: projectDirectory,
    hasPackageJson,
    hasGitRepo,
    hookStatus,
    hasAgentGuard: agentGuard,
    lastScanAt,
    lastScanSummary: summary,
    packageJsonChangedSinceScan: packageChanged,
    protectionLevel,
    statusHeadline: HEADLINE_BY_LEVEL[protectionLevel],
    rerunAdvice: buildRerunAdvice(protectionLevel, facts),
  };
}

function listProjectDirectories(baseParentDir: string): string[] {
  let entries;

  try {
    entries = readdirSync(baseParentDir, { withFileTypes: true });
  } catch {
    return [];
  }

  return entries
    .filter((entry) => entry.isDirectory())
    .filter((entry) => !(SKIPPED_DIRECTORY_NAMES as readonly string[]).includes(entry.name))
    .map((entry) => join(baseParentDir, entry.name))
    .sort((left, right) => basename(left).localeCompare(basename(right), "en"))
    .slice(0, MAX_DISCOVERED_PROJECTS);
}

/**
 * The one shape the `/status` panel renders. `ShellNpmGuardStatus` speaks in
 * profile terms (`bashInstalled`, `powershellProfiles`), so handing it to the
 * UI unchanged left `gitBashConfigured` / `powerShellConfigured` undefined —
 * both labels rendered `Off` while `installed` turned the button on. Every
 * surface that reports the terminal guard maps through here first.
 */
export function toSystemTerminalGuardStatus(
  status: ShellNpmGuardStatus,
): SystemTerminalGuardStatus {
  return {
    installed: status.installed,
    gitBashConfigured: status.bashInstalled,
    powerShellConfigured: status.powershellProfiles.some((profile) => profile.installed),
    bashProfilePath: status.bashProfilePath,
    powershellProfiles: status.powershellProfiles.map((profile) => ({
      path: profile.path,
      installed: profile.installed,
    })),
  };
}

/**
 * Every local project with the facts the Project Status tab renders:
 * the commit hook generation, the `AGENTS.md` rule, whether `package.json`
 * changed after the last scan, and a plain-English verdict.
 */
export function getProjectsProtectionStatus(
  options: ProjectStatusOptions = {},
): ProjectsProtectionStatus {
  const baseParentDir = resolve(options.baseParentDir ?? dirname(PACKAGE_ROOT));
  const centralRoot = resolve(options.centralRoot ?? PACKAGE_ROOT);
  const centralStore = readAuditStore(centralRoot);
  const guard = getShellNpmGuardStatus({
    ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }),
    ...(options.psProfilePaths === undefined ? {} : { psProfilePaths: options.psProfilePaths }),
  });

  return {
    shellGuard: toSystemTerminalGuardStatus(guard),
    projects: listProjectDirectories(baseParentDir).map((projectDirectory) =>
      describeProject(projectDirectory, centralStore),
    ),
  };
}

export { describeProjectScan, formatProjectScanTime } from "@/lib/dashboard/plain-english";
