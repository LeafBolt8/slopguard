/**
 * Read-only host diagnostics.
 *
 * `wonderguard doctor` answers one question per prerequisite: is the thing this
 * PC needs present, missing or broken? Nothing here writes, installs, changes a
 * policy or touches the registry. The only process it starts is a read-only
 * `powershell.exe -NoProfile` probe, spawned without a shell.
 *
 * The facts are collected behind `DoctorProbeRunner`, so the decision logic is
 * a pure function over a plain object and every Windows 11 scenario can be
 * tested without a Windows 11 host.
 */

import { constants } from "node:fs";
import { accessSync, existsSync, statSync } from "node:fs";
import { win32 } from "node:path";

import {
  INSTALL_MANIFEST_FILENAME,
  getInstallManifestPath,
  readInstallManifest,
} from "@/lib/core/install-manifest";
import { safeExecFile } from "@/lib/core/safe-spawn";
import { getWonderGuardHomeDir } from "@/lib/core/store";

export const CSC_PATH = "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe";
export const POWERSHELL_EXECUTABLE = "powershell.exe";
export const POWERSHELL_PROBE_TIMEOUT_MS = 15_000;
export const REQUIRED_NODE_MAJOR = 22;
export const SMART_APP_CONTROL_REGISTRY_PATH =
  "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\CI\\Policy";
export const SMART_APP_CONTROL_VALUE_NAME = "VerifiedAndReputablePolicyState";

export type DoctorCheckStatus = "ok" | "warning" | "problem" | "unavailable";

export interface DoctorCheck {
  readonly id: string;
  readonly title: string;
  readonly status: DoctorCheckStatus;
  readonly summary: string;
  readonly action: string | null;
  readonly details: Readonly<Record<string, string | number | boolean | null>>;
}

export interface DoctorReport {
  readonly generatedAt: string;
  readonly platform: string;
  readonly healthy: boolean;
  readonly checks: readonly DoctorCheck[];
}

export interface DoctorDefenderFacts {
  readonly realTimeProtectionEnabled: boolean | null;
  readonly tamperProtected: boolean | null;
}

export interface DoctorProfileFacts {
  readonly path: string | null;
  readonly exists: boolean;
  readonly oneDrive: boolean;
}

export interface DoctorHostFacts {
  readonly platform: string;
  readonly nodeVersion: string;
  readonly nodePath: string;
  readonly cscPath: string;
  readonly cscExists: boolean;
  readonly homeDir: string;
  readonly homeWritable: boolean;
  readonly manifestFileExists: boolean;
  readonly manifestValid: boolean;
  readonly defender: DoctorDefenderFacts | null;
  readonly smartAppControlState: number | null;
  readonly profile: DoctorProfileFacts | null;
  readonly executionPolicies: Readonly<Record<string, string>> | null;
}

export interface DoctorProbeRunner {
  collect(): DoctorHostFacts | Promise<DoctorHostFacts>;
}

export type DoctorEnvironment = Readonly<Record<string, string | undefined>>;

export interface DoctorOptions {
  readonly env?: DoctorEnvironment;
  readonly runner?: DoctorProbeRunner;
  readonly now?: Date;
}

const POLICY_PRECEDENCE: readonly string[] = Object.freeze([
  "MachinePolicy",
  "UserPolicy",
  "CurrentUser",
  "LocalMachine",
]);

const BLOCKING_POLICIES: readonly string[] = Object.freeze(["Restricted", "AllSigned"]);

function readBoolean(output: string, key: string): boolean | null {
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed.startsWith(`${key}=`)) {
      continue;
    }

    const raw = trimmed.slice(key.length + 1).trim().toLowerCase();

    if (raw === "true") {
      return true;
    }

    if (raw === "false") {
      return false;
    }

    return null;
  }

  return null;
}

function readKeyValue(output: string, key: string): string | null {
  for (const line of output.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (trimmed.startsWith(`${key}=`)) {
      return trimmed.slice(key.length + 1).trim();
    }
  }

  return null;
}

/**
 * Read a boolean property whether it is written as the probe key
 * (`REAL_TIME_PROTECTION_ENABLED`) or as the PowerShell property name
 * (`RealTimeProtectionEnabled`). `TamperProtection` is deliberately not an
 * alias: that property does not exist on Windows 11 and reading it yields a
 * false "unknown".
 */
function readPropertyBoolean(output: string, propertyName: string): boolean | null {
  const wanted = propertyName.toLowerCase().replace(/_/g, "");

  for (const line of output.split(/\r?\n/)) {
    const separator = line.indexOf("=");

    if (separator === -1) {
      continue;
    }

    const candidate = line.slice(0, separator).trim().toLowerCase().replace(/_/g, "");

    if (candidate !== wanted) {
      continue;
    }

    const raw = line.slice(separator + 1).trim().toLowerCase();

    if (raw === "true") {
      return true;
    }

    if (raw === "false") {
      return false;
    }

    return null;
  }

  return null;
}

/** Read RealTimeProtectionEnabled and IsTamperProtected; the latter is the real field. */
export function parseDefenderStatus(stdout: string): DoctorDefenderFacts {
  return {
    realTimeProtectionEnabled: readPropertyBoolean(stdout, "RealTimeProtectionEnabled"),
    tamperProtected: readPropertyBoolean(stdout, "IsTamperProtected"),
  };
}

/** Read `VerifiedAndReputablePolicyState`: 0 off, 1 enforcing, 2 evaluating. */
export function parseSmartAppControlState(stdout: string): number | null {
  const raw = readKeyValue(stdout, "SAC_STATE");

  if (raw === null || raw.toLowerCase() === "absent") {
    return null;
  }

  const parsed = Number(raw);

  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function parseProfileProbe(stdout: string): DoctorProfileFacts {
  const path = readKeyValue(stdout, "PROFILE_PATH");
  const exists = readBoolean(stdout, "PROFILE_EXISTS") === true;
  const oneDrive = readKeyValue(stdout, "PROFILE_ONEDRIVE")?.toUpperCase() === "YES";

  return {
    path: path === null || path.length === 0 ? null : path,
    exists,
    oneDrive,
  };
}

/**
 * Parse `Get-ExecutionPolicy -List`.
 *
 * Accepts both the table the probe prints and the `POLICY=<scope>=<value>` form,
 * because the table columns move between Windows builds.
 */
export function parseExecutionPolicyList(stdout: string): Record<string, string> {
  const policies: Record<string, string> = {};

  for (const line of stdout.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (trimmed.length === 0 || trimmed.startsWith("Scope") || /^[- ]+$/.test(trimmed)) {
      continue;
    }

    if (trimmed.startsWith("POLICY=")) {
      const [, scope, value] = trimmed.split("=");

      if (scope !== undefined && value !== undefined) {
        policies[scope] = value;
      }

      continue;
    }

    const parts = trimmed.split(/\s+/);

    if (parts.length < 2) {
      continue;
    }

    const scope = parts[0];
    const value = parts[parts.length - 1];

    if (scope !== undefined && value !== undefined) {
      policies[scope] = value;
    }
  }

  return policies;
}

function isWritableDirectory(directory: string): boolean {
  let current = directory;

  while (!existsSync(current)) {
    const parent = win32.dirname(current);

    if (parent === current) {
      return false;
    }

    current = parent;
  }

  try {
    if (!statSync(current).isDirectory()) {
      return false;
    }

    accessSync(current, constants.W_OK);

    return true;
  } catch {
    return false;
  }
}

function runPowerShell(script: string): string | null {
  const result = safeExecFile(
    POWERSHELL_EXECUTABLE,
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
    { timeoutMs: POWERSHELL_PROBE_TIMEOUT_MS },
  );

  return result.exitCode === 0 ? result.stdout : null;
}

const DEFENDER_SCRIPT = [
  "$s = Get-MpComputerStatus",
  "'REAL_TIME_PROTECTION_ENABLED=' + $s.RealTimeProtectionEnabled",
  "'IS_TAMPER_PROTECTED=' + $s.IsTamperProtected",
].join("; ");

const SMART_APP_CONTROL_SCRIPT = [
  `$k = '${SMART_APP_CONTROL_REGISTRY_PATH}'`,
  `$v = Get-ItemProperty -Path $k -Name ${SMART_APP_CONTROL_VALUE_NAME} -ErrorAction SilentlyContinue`,
  "if ($null -eq $v) { 'SAC_STATE=absent' } else { 'SAC_STATE=' + $v." +
    SMART_APP_CONTROL_VALUE_NAME +
    " }",
].join("; ");

const PROFILE_SCRIPT = [
  "$p = $PROFILE.CurrentUserCurrentHost",
  "'PROFILE_PATH=' + $p",
  "'PROFILE_EXISTS=' + (Test-Path -LiteralPath $p)",
  "'PROFILE_ONEDRIVE=' + $(if ($p -like '*OneDrive*') { 'YES' } else { 'NO' })",
  "Get-ExecutionPolicy -List | ForEach-Object { 'POLICY=' + $_.Scope + '=' + $_.ExecutionPolicy }",
].join("; ");

/** Collect the real host facts with read-only probes. Never throws. */
export function collectHostFacts(env: DoctorEnvironment = process.env): DoctorHostFacts {
  const platform = process.platform;
  const homeDir = getWonderGuardHomeDir(env);
  const manifestPath = getInstallManifestPath(env);
  const manifestFileExists = existsSync(manifestPath);
  const isWindows = platform === "win32";

  const defenderOutput = isWindows ? runPowerShell(DEFENDER_SCRIPT) : null;
  const smartAppControlOutput = isWindows ? runPowerShell(SMART_APP_CONTROL_SCRIPT) : null;
  const profileOutput = isWindows ? runPowerShell(PROFILE_SCRIPT) : null;

  return {
    platform,
    nodeVersion: process.version,
    nodePath: process.execPath,
    cscPath: CSC_PATH,
    cscExists: isWindows && existsSync(CSC_PATH),
    homeDir,
    homeWritable: isWritableDirectory(homeDir),
    manifestFileExists,
    manifestValid: !manifestFileExists || readInstallManifest(env) !== null,
    defender: defenderOutput === null ? null : parseDefenderStatus(defenderOutput),
    smartAppControlState:
      smartAppControlOutput === null ? null : parseSmartAppControlState(smartAppControlOutput),
    profile: profileOutput === null ? null : parseProfileProbe(profileOutput),
    executionPolicies: profileOutput === null ? null : parseExecutionPolicyList(profileOutput),
  };
}

function nodeMajor(version: string): number {
  const match = /^v?(\d+)/.exec(version);

  return match?.[1] === undefined ? 0 : Number(match[1]);
}

function buildNodeCheck(facts: DoctorHostFacts): DoctorCheck {
  const major = nodeMajor(facts.nodeVersion);
  const details = {
    version: facts.nodeVersion,
    path: facts.nodePath,
    requiredMajor: REQUIRED_NODE_MAJOR,
  };

  if (major >= REQUIRED_NODE_MAJOR) {
    return {
      id: "node",
      title: "The program that runs Wonder Guard",
      status: "ok",
      summary: `Version ${facts.nodeVersion} is installed and ready.`,
      action: null,
      details,
    };
  }

  return {
    id: "node",
    title: "The program that runs Wonder Guard",
    status: "problem",
    summary: `Version ${facts.nodeVersion} is too old. Wonder Guard needs version ${REQUIRED_NODE_MAJOR} or newer.`,
    action: "Install the current version of Node.js from nodejs.org, then run this check again.",
    details,
  };
}

function buildHelperBuilderCheck(facts: DoctorHostFacts): DoctorCheck {
  const details = { path: facts.cscPath, present: facts.cscExists };

  if (facts.platform !== "win32") {
    return {
      id: "helper-builder",
      title: "The tool that builds Wonder Guard's helper programs",
      status: "unavailable",
      summary: "This check only applies on Windows.",
      action: null,
      details,
    };
  }

  if (!facts.cscExists) {
    return {
      id: "helper-builder",
      title: "The tool that builds Wonder Guard's helper programs",
      status: "problem",
      summary: "Windows is missing the tool Wonder Guard uses to build its small helper programs.",
      action: "Run Windows Update, then run this check again.",
      details,
    };
  }

  return {
    id: "helper-builder",
    title: "The tool that builds Wonder Guard's helper programs",
    status: "ok",
    summary: "Windows already includes it here.",
    action: null,
    details,
  };
}

function buildHomeCheck(facts: DoctorHostFacts): DoctorCheck {
  const details = {
    path: facts.homeDir,
    writable: facts.homeWritable,
    manifestPath: win32.join(facts.homeDir, INSTALL_MANIFEST_FILENAME),
    manifestValid: facts.manifestValid,
  };

  if (!facts.homeWritable) {
    return {
      id: "home-store",
      title: "The folder where Wonder Guard keeps its notes",
      status: "problem",
      summary: `Wonder Guard cannot save its notes in ${facts.homeDir}.`,
      action: "Choose a folder Wonder Guard can write to, then run this check again.",
      details,
    };
  }

  if (facts.manifestFileExists && !facts.manifestValid) {
    return {
      id: "home-store",
      title: "The folder where Wonder Guard keeps its notes",
      status: "problem",
      summary: "The list of changes Wonder Guard made on this PC is damaged and cannot be read.",
      action: `Move this file aside and run the check again: ${details.manifestPath}`,
      details,
    };
  }

  return {
    id: "home-store",
    title: "The folder where Wonder Guard keeps its notes",
    status: "ok",
    summary: "Wonder Guard can save its notes here.",
    action: null,
    details,
  };
}

function buildDefenderCheck(facts: DoctorHostFacts): DoctorCheck {
  const details = {
    realTimeProtectionEnabled: facts.defender?.realTimeProtectionEnabled ?? null,
    tamperProtected: facts.defender?.tamperProtected ?? null,
  };

  if (facts.defender === null || facts.defender.realTimeProtectionEnabled === null) {
    return {
      id: "defender",
      title: "Windows real-time protection",
      status: "unavailable",
      summary: "Windows protection details are not available on this PC.",
      action: null,
      details,
    };
  }

  if (!facts.defender.realTimeProtectionEnabled) {
    return {
      id: "defender",
      title: "Windows real-time protection",
      status: "warning",
      summary: "Windows real-time protection is off, so new files are not scanned as they arrive.",
      action: "Turn real-time protection back on in Windows Security.",
      details,
    };
  }

  return {
    id: "defender",
    title: "Windows real-time protection",
    status: "ok",
    summary: "Windows is scanning new files as they arrive.",
    action: null,
    details,
  };
}

function buildSmartAppControlCheck(facts: DoctorHostFacts): DoctorCheck {
  const details = { state: facts.smartAppControlState };

  if (facts.smartAppControlState === null) {
    return {
      id: "smart-app-control",
      title: "Windows app protection",
      status: "unavailable",
      summary: "Windows app protection is not available on this PC.",
      action: null,
      details,
    };
  }

  if (facts.smartAppControlState === 1) {
    return {
      id: "smart-app-control",
      title: "Windows app protection",
      status: "warning",
      summary:
        "Smart App Control is set to block apps it does not recognise, so Wonder Guard's unsigned helper programs may be blocked.",
      action:
        "If a helper program will not start, open Windows Security, then App & browser control, and change Smart App Control.",
      details,
    };
  }

  if (facts.smartAppControlState === 2) {
    return {
      id: "smart-app-control",
      title: "Windows app protection",
      status: "warning",
      summary:
        "Smart App Control is learning which apps to trust and may ask about Wonder Guard's helper programs.",
      action:
        "If Windows asks about a Wonder Guard helper, allow it only when you started Wonder Guard yourself.",
      details,
    };
  }

  return {
    id: "smart-app-control",
    title: "Windows app protection",
    status: "ok",
    summary: "Smart App Control is off, so it will not block Wonder Guard's helper programs.",
    action: null,
    details,
  };
}

function buildProfileCheck(facts: DoctorHostFacts): DoctorCheck {
  if (facts.profile === null) {
    return {
      id: "powershell-profile",
      title: "Your PowerShell profile",
      status: "unavailable",
      summary: "This check only applies on Windows.",
      action: null,
      details: { path: null, exists: false, oneDrive: false },
    };
  }

  const details = {
    path: facts.profile.path,
    exists: facts.profile.exists,
    oneDrive: facts.profile.oneDrive,
  };

  if (facts.profile.oneDrive) {
    return {
      id: "powershell-profile",
      title: "Your PowerShell profile",
      status: "ok",
      summary: `Your PowerShell profile is kept in OneDrive at ${facts.profile.path ?? "an unknown path"}.`,
      action: null,
      details,
    };
  }

  return {
    id: "powershell-profile",
    title: "Your PowerShell profile",
    status: "ok",
    summary:
      facts.profile.exists
        ? `Your PowerShell profile is here: ${facts.profile.path ?? "an unknown path"}.`
        : `There is no PowerShell profile yet at ${facts.profile.path ?? "an unknown path"}.`,
    action: null,
    details,
  };
}

function effectivePolicy(policies: Readonly<Record<string, string>>): string | null {
  for (const scope of POLICY_PRECEDENCE) {
    const value = policies[scope];

    if (value !== undefined && value !== "Undefined") {
      return value;
    }
  }

  return null;
}

function buildPolicyCheck(facts: DoctorHostFacts): DoctorCheck {
  const policies = facts.executionPolicies;

  if (policies === null || Object.keys(policies).length === 0) {
    return {
      id: "powershell-policy",
      title: "Script permissions",
      status: "unavailable",
      summary: "This check only applies on Windows.",
      action: null,
      details: { effective: null },
    };
  }

  const effective = effectivePolicy(policies);
  const details: Record<string, string | number | boolean | null> = {
    effective,
    ...policies,
  };

  if (effective !== null && BLOCKING_POLICIES.includes(effective)) {
    return {
      id: "powershell-policy",
      title: "Script permissions",
      status: "warning",
      summary: `Windows is set to "${effective}", which stops local scripts from running.`,
      action:
        "Allow local scripts for your account in PowerShell settings, then run this check again. Wonder Guard never changes this for you.",
      details,
    };
  }

  return {
    id: "powershell-policy",
    title: "Script permissions",
    status: "ok",
    summary:
      effective === null
        ? "Windows is using its default script setting."
        : `Windows allows local scripts for your account ("${effective}").`,
    action: null,
    details,
  };
}

/** Build the report from collected facts; pure and deterministic for a given clock. */
export function buildDoctorReport(facts: DoctorHostFacts, now: Date = new Date()): DoctorReport {
  const checks = [
    buildNodeCheck(facts),
    buildHelperBuilderCheck(facts),
    buildHomeCheck(facts),
    buildDefenderCheck(facts),
    buildSmartAppControlCheck(facts),
    buildProfileCheck(facts),
    buildPolicyCheck(facts),
  ];

  return {
    generatedAt: now.toISOString(),
    platform: facts.platform,
    healthy: checks.every((check) => check.status !== "problem"),
    checks,
  };
}

export async function runDoctorDiagnostics(options: DoctorOptions = {}): Promise<DoctorReport> {
  const env = options.env ?? process.env;
  const facts = await (options.runner?.collect() ?? collectHostFacts(env));

  return buildDoctorReport(facts, options.now ?? new Date());
}
