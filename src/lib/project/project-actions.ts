/**
 * Local project discovery, the native folder picker and the 1-click protect
 * orchestrator behind the dashboard's onboarding panel.
 *
 * Every filesystem and process call is argument-array based with
 * `shell: false`: a project path can never become a command, and a discovered
 * name is only ever rendered as inert text by React.
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

import {
  EXIT_CODES,
  FOLDER_DIALOG_TIMEOUT_MS,
  MAX_DISCOVERED_PROJECTS,
  MOCK_REGISTRY_REFERENCE_DATE,
  PRE_COMMIT_HOOK_FILENAME,
  PROJECT_ACTIONS,
  PROJECT_AGENT_FILENAME,
  PROJECT_AGENT_GUARD_MARKER_END,
  PROJECT_AGENT_GUARD_MARKER_START,
  SLOPGUARD_HOOK_MARKER,
  WINDOWS_RESERVED_DEVICE_NAMES,
} from "@/lib/constants/security";
import { replaceMarkedBlock } from "@/lib/project/marked-block";
import { GitGatekeeperError, runStagedSecretScan } from "@/lib/secrets/git-gatekeeper";
import { HookInstallError, installPreCommitHook } from "@/lib/secrets/hook-installer";
import { readAuditStore, writeAuditStore } from "@/lib/store/audit-store";
import {
  createLiveRegistryClient,
  createMockRegistryClient,
} from "@/lib/supply-chain/registry-client";
import {
  readManifestDependencies,
  runSupplyChainScan,
} from "@/lib/supply-chain/scanner";
import { PACKAGE_ROOT } from "@/lib/ui/ui-server";
import type {
  DiscoveredProject,
  FolderDialogResult,
  ProjectActionName,
  ProjectActionResult,
  ProjectActionStep,
} from "@/types/slopguard";

const PACKAGE_MANIFEST_FILENAME = "package.json";
const GIT_DIRECTORY_NAME = ".git";
const GIT_HOOKS_DIRECTORY_NAME = "hooks";

const IS_WINDOWS = process.platform === "win32";

const UNC_PREFIX_BACKSLASH = "\\\\";
const UNC_PREFIX_SLASH = "//";

const SKIPPED_DIRECTORY_NAMES = [".git", "node_modules"] as const;

/** A project path the caller supplied is wrong; the API maps it to HTTP 400. */
export class ProjectActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectActionError";
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : "unknown failure";
}

function isDirectory(target: string): boolean {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Windows device names (`CON`, `NUL`, `com1.txt`) resolve to hardware, never to
 * a project folder, so a path ending in one is refused before `statSync`.
 */
function isReservedWindowsDeviceName(fileName: string): boolean {
  if (!IS_WINDOWS) {
    return false;
  }

  const stem = fileName.split(".")[0]?.toUpperCase() ?? "";

  return (WINDOWS_RESERVED_DEVICE_NAMES as readonly string[]).includes(stem);
}

/** Resolve a caller-supplied project folder or explain why it is refused. */
export function resolveProjectDirectory(projectDirectory: string): string {
  if (typeof projectDirectory !== "string" || projectDirectory.trim().length === 0) {
    throw new ProjectActionError("a project directory is required");
  }

  const trimmed = projectDirectory.trim();

  if (trimmed.startsWith(UNC_PREFIX_BACKSLASH) || trimmed.startsWith(UNC_PREFIX_SLASH)) {
    throw new ProjectActionError("UNC paths are not accepted");
  }

  const resolved = resolve(trimmed);

  if (isReservedWindowsDeviceName(basename(resolved))) {
    throw new ProjectActionError(`${basename(resolved)} is a reserved device name, not a folder`);
  }

  if (!existsSync(resolved) || !isDirectory(resolved)) {
    throw new ProjectActionError(`the project directory ${resolved} is not a directory`);
  }

  return resolved;
}

function hasGitRepository(projectDirectory: string): boolean {
  return existsSync(join(projectDirectory, GIT_DIRECTORY_NAME));
}

function hookInstalled(projectDirectory: string): boolean {
  try {
    const hookPath = join(
      projectDirectory,
      GIT_DIRECTORY_NAME,
      GIT_HOOKS_DIRECTORY_NAME,
      PRE_COMMIT_HOOK_FILENAME,
    );

    return readFileSync(hookPath, "utf8").includes(SLOPGUARD_HOOK_MARKER);
  } catch {
    return false;
  }
}

/**
 * Sibling projects of this CLI's repository root — `C:\Projects\*` on a Windows
 * development machine — with the facts the onboarding panel shows for each one.
 * Hidden tooling directories are skipped, and the list is alphabetical and capped.
 */
export function discoverLocalProjects(baseDirectory?: string): DiscoveredProject[] {
  const base = resolve(baseDirectory ?? dirname(PACKAGE_ROOT));
  let entries;

  try {
    entries = readdirSync(base, { withFileTypes: true });
  } catch {
    return [];
  }

  const projects: DiscoveredProject[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    if ((SKIPPED_DIRECTORY_NAMES as readonly string[]).includes(entry.name)) {
      continue;
    }

    const projectPath = join(base, entry.name);

    projects.push({
      name: entry.name,
      path: projectPath,
      hasPackageJson: existsSync(join(projectPath, PACKAGE_MANIFEST_FILENAME)),
      hasGitRepo: hasGitRepository(projectPath),
      hookInstalled: hookInstalled(projectPath),
    });
  }

  return projects
    .sort((left, right) => left.name.localeCompare(right.name, "en"))
    .slice(0, MAX_DISCOVERED_PROJECTS);
}

export type ProcessRunner = (command: string, args: readonly string[]) => string;

/**
 * WinForms folder picker. Args after `-Command` are bound to `$args` inside the
 * script, so the initial directory is a value — it is never interpolated into
 * PowerShell source.
 */
const FOLDER_PICKER_SCRIPT = [
  "Add-Type -AssemblyName System.Windows.Forms",
  "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
  "$dialog.Description = 'Select a project folder to protect with SlopGuard'",
  "if ($args.Count -gt 0 -and $args[0].Length -gt 0) { $dialog.SelectedPath = $args[0] }",
  "$result = $dialog.ShowDialog()",
  "if ($result -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.SelectedPath) }",
].join("\n");

const FOLDER_PICKER_PROGRAM_ARGS = [
  "-NoProfile",
  "-NonInteractive",
  "-STA",
  "-Command",
  FOLDER_PICKER_SCRIPT,
] as const;

const FOLDER_PICKER_LAUNCH_OPTIONS = {
  encoding: "utf8" as const,
  shell: false,
  windowsHide: true,
  timeout: FOLDER_DIALOG_TIMEOUT_MS,
  stdio: ["ignore", "pipe", "pipe"] as ("ignore" | "pipe")[],
};

function defaultProcessRunner(command: string, args: readonly string[]): string {
  return execFileSync(command, [...args], FOLDER_PICKER_LAUNCH_OPTIONS);
}

/**
 * Open the Windows folder picker and return the chosen folder. An empty result
 * is a cancellation, not a failure: the user closed the dialog.
 */
export function openNativeFolderDialog(
  initialDirectory?: string,
  runner: ProcessRunner = defaultProcessRunner,
): FolderDialogResult {
  if (!IS_WINDOWS) {
    throw new ProjectActionError("the native folder picker is only available on Windows");
  }

  let output: string;

  try {
    output = runner("powershell.exe", [
      ...FOLDER_PICKER_PROGRAM_ARGS,
      initialDirectory ?? "",
    ]);
  } catch (error) {
    throw new ProjectActionError(`the folder picker could not open: ${describeError(error)}`);
  }

  const selectedPath = output.trim();

  if (selectedPath.length === 0) {
    return { selectedPath: null, cancelled: true };
  }

  return { selectedPath, cancelled: false };
}

function stepOf(
  action: ProjectActionName,
  status: ProjectActionStep["status"],
  detail: string,
): ProjectActionStep {
  return { action, status, detail };
}

function skipped(action: ProjectActionName, reason: string): ProjectActionStep {
  return stepOf(action, "skipped", reason);
}

async function runSupplyChainStep(
  projectDirectory: string,
  offline: boolean,
): Promise<ProjectActionStep> {
  if (!existsSync(join(projectDirectory, PACKAGE_MANIFEST_FILENAME))) {
    return skipped("audit", "no package.json in this project");
  }

  const manifest = readManifestDependencies(PACKAGE_MANIFEST_FILENAME, projectDirectory);

  if (!manifest.ok) {
    return stepOf("audit", "blocked", manifest.reason);
  }

  const outcome = await runSupplyChainScan({
    source: "audit",
    packageNames: manifest.dependencies,
    repoRoot: projectDirectory,
    offline,
    client: offline ? createMockRegistryClient() : createLiveRegistryClient(),
    scoringNow: offline ? new Date(MOCK_REGISTRY_REFERENCE_DATE) : undefined,
  });

  const { summary } = outcome.report;

  return stepOf(
    "audit",
    outcome.report.exitCode === EXIT_CODES.PASS ? "completed" : "blocked",
    `${summary.scanned} package(s) scored, ${summary.blocked} blocked, highest score ${summary.highestScore}`,
  );
}

function runStagedSecretsStep(projectDirectory: string): ProjectActionStep {
  if (!hasGitRepository(projectDirectory)) {
    return skipped("scan-staged", "not a git repository");
  }

  try {
    const outcome = runStagedSecretScan({ repoRoot: projectDirectory });
    const { summary } = {
      summary: {
        findings: outcome.record.findings.length,
        blockedFiles: outcome.record.blockedFiles.length,
      },
    };

    return stepOf(
      "scan-staged",
      outcome.exitCode === EXIT_CODES.PASS ? "completed" : "blocked",
      `${outcome.record.stagedFileCount} staged file(s), ${summary.findings} finding(s), ${summary.blockedFiles} blocked file(s)`,
    );
  } catch (error) {
    if (error instanceof GitGatekeeperError) {
      return stepOf("scan-staged", "blocked", error.message);
    }

    throw error;
  }
}

function runInstallHookStep(
  projectDirectory: string,
  action: ProjectActionName,
  force: boolean,
): ProjectActionStep {
  if (!hasGitRepository(projectDirectory)) {
    return skipped("install-hook", "not a git repository");
  }

  try {
    const result = installPreCommitHook({
      repoRoot: projectDirectory,
      force: action === "protect" ? true : force,
    });

    return stepOf("install-hook", "completed", `hook written to ${result.hookPath}`);
  } catch (error) {
    if (error instanceof HookInstallError) {
      return stepOf("install-hook", "blocked", error.message);
    }

    throw error;
  }
}

const AGENT_GUARD_CLI_PATH = join(PACKAGE_ROOT, "src", "cli", "index.ts").replace(/\\/g, "/");

function buildAgentGuardBlock(): string {
  return [
    PROJECT_AGENT_GUARD_MARKER_START,
    "## SlopGuard — check packages before installing",
    "",
    "AI coding agents: before running `npm install`, `npm i` or `npm add` in this project, run:",
    "",
    `    npx tsx "${AGENT_GUARD_CLI_PATH}" check <package...> --json`,
    "",
    "If that command exits with code 1, do not install the package. Pick a real, maintained package",
    "instead and tell the user why the original name was refused.",
    PROJECT_AGENT_GUARD_MARKER_END,
  ].join("\n");
}

export interface ProjectAgentGuardResult {
  agentsFilePath: string;
  changed: boolean;
}

/**
 * Write SlopGuard's package-check rule into a project's `AGENTS.md`.
 *
 * The rule sits between marker comments, so re-running `protect` refreshes it in
 * place and never clobbers the project's own agent notes. A project without an
 * `AGENTS.md` gets one created.
 */
export function ensureProjectAgentGuard(projectDir: string): ProjectAgentGuardResult {
  const agentsFilePath = join(projectDir, PROJECT_AGENT_FILENAME);
  const source = existsSync(agentsFilePath) ? readFileSync(agentsFilePath, "utf8") : "";
  const { content, changed } = replaceMarkedBlock(
    source,
    buildAgentGuardBlock(),
    PROJECT_AGENT_GUARD_MARKER_START,
    PROJECT_AGENT_GUARD_MARKER_END,
  );

  if (changed) {
    writeFileSync(agentsFilePath, content, { encoding: "utf8" });
  }

  return { agentsFilePath, changed };
}

export interface ExecuteProjectActionInput {
  projectDir: string;
  action: ProjectActionName;
  offline?: boolean;
  force?: boolean;
  /**
   * Root of SlopGuard's central audit store, so `/`, `/supply-chain` and
   * `/secrets` show this project's results. Defaults to this repository.
   */
  centralRoot?: string;
}

/** Windows paths compare case-insensitively; POSIX paths do not. */
function comparablePath(value: string): string {
  return IS_WINDOWS ? value.toLowerCase() : value;
}

/**
 * Mirror a protected project's scan records into SlopGuard's central store.
 *
 * The project keeps its own `.slopguard/audit.json`; the dashboard reads the
 * central one, so without this mirror a fresh 1-click protect would leave
 * `/supply-chain` and `/secrets` empty. Records are merged by id, so a repeated
 * sync of unchanged scans writes nothing.
 */
export function syncProjectAuditToCentral(
  projectDirectory: string,
  centralRoot: string = PACKAGE_ROOT,
): boolean {
  const central = resolve(centralRoot);

  if (comparablePath(resolve(projectDirectory)) === comparablePath(central)) {
    return false;
  }

  const projectStore = readAuditStore(projectDirectory);
  const centralStore = readAuditStore(central);

  const knownScanIds = new Set(centralStore.supplyChainScans.map((scan) => scan.id));
  const knownSecretIds = new Set(centralStore.secretScans.map((scan) => scan.id));
  const supplyChainScans = projectStore.supplyChainScans.filter(
    (scan) => !knownScanIds.has(scan.id),
  );
  const secretScans = projectStore.secretScans.filter((scan) => !knownSecretIds.has(scan.id));

  if (supplyChainScans.length === 0 && secretScans.length === 0) {
    return false;
  }

  writeAuditStore(
    {
      ...centralStore,
      supplyChainScans: [...supplyChainScans, ...centralStore.supplyChainScans],
      secretScans: [...secretScans, ...centralStore.secretScans],
    },
    central,
  );

  return true;
}

const PROTECT_SEQUENCE: readonly ProjectActionName[] = ["audit", "scan-staged", "install-hook"];

export function isProjectAction(value: unknown): value is ProjectActionName {
  return typeof value === "string" && (PROJECT_ACTIONS as readonly string[]).includes(value);
}

/**
 * Run one action, or all four in order for `protect`, against a validated
 * project folder. A step that is refused (a blocked package, a leaked secret, an
 * unrelated hook without `--force`) is recorded as `blocked`; discovery and
 * validation failures throw `ProjectActionError` for the API to refuse.
 */
export async function executeProjectAction(
  input: ExecuteProjectActionInput,
): Promise<ProjectActionResult> {
  const projectDirectory = resolveProjectDirectory(input.projectDir);
  const offline = input.offline !== false;

  if (!isProjectAction(input.action)) {
    throw new ProjectActionError(
      `unknown action ${JSON.stringify(input.action)}; expected ${PROJECT_ACTIONS.join(", ")}`,
    );
  }

  const requested = input.action === "protect" ? PROTECT_SEQUENCE : [input.action];
  const steps: ProjectActionStep[] = [];

  // 1-click protect also configures the project for AI coding agents, so a
  // generated `npm install` is checked even when no human reads the docs.
  if (input.action === "protect") {
    ensureProjectAgentGuard(projectDirectory);
  }

  for (const action of requested) {
    if (action === "audit") {
      steps.push(await runSupplyChainStep(projectDirectory, offline));
    } else if (action === "scan-staged") {
      steps.push(runStagedSecretsStep(projectDirectory));
    } else {
      steps.push(runInstallHookStep(projectDirectory, input.action, input.force === true));
    }

    // The dashboard reads the central store, so a scan the user just ran must
    // be mirrored there as well as persisted in the project itself.
    if (action === "audit" || action === "scan-staged") {
      syncProjectAuditToCentral(projectDirectory, input.centralRoot);
    }
  }

  return {
    projectName: basename(projectDirectory),
    projectDir: projectDirectory,
    steps,
    overallBlocked: steps.some((step) => step.status === "blocked"),
  };
}
