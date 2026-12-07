#!/usr/bin/env node
/**
 * The unified `wonderguard` command.
 *
 * Five verbs, one exit-code contract:
 *   0 clean, 1 findings, 2 usage, 3 internal.
 *
 * `status` and `doctor` lead with everyday words; `--json` carries the same
 * facts for a machine. `uninstall` is dry-run only in this build: it prints the
 * exact plan and never removes anything.
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import { win32 } from "node:path";
import { parseArgs } from "node:util";

import packageJson from "../../package.json";
import { isDirectExecution } from "@/cli/entrypoint";
import { runSlopguardCli } from "@/cli/index";
import {
  ALL_GUARD_MODULES,
  MODULE_OPERATIONAL_STATES,
  MODULE_PLAIN_METADATA,
  MODULE_STATE_LABELS,
  type GuardModuleId,
  type ModuleOperationalState,
} from "@/lib/core/contracts";
import {
  runDoctorDiagnostics,
  type DoctorCheckStatus,
  type DoctorProbeRunner,
  type DoctorReport,
} from "@/lib/core/doctor";
import {
  buildUninstallPlan,
  readInstallManifest,
  type UninstallPlan,
} from "@/lib/core/install-manifest";
import {
  migrateLegacySlopguardDir,
  type MigrationResult,
} from "@/lib/core/migration";
import { getWonderGuardHomeDir } from "@/lib/core/store";
import { safeWriteStderr, safeWriteStdout } from "@/lib/core/terminal-sanitizer";
import {
  ClipInputTooLargeError,
  scanClipboardText,
} from "@/lib/modules/clip/text-scanner";
import {
  InvalidUrlError,
  inspectClipboardUrl,
} from "@/lib/modules/clip/url-inspector";
import {
  runClipboardWatch,
  type ClipboardPoller,
} from "@/lib/modules/clip/watch";
import type { Finding, FindingSeverity } from "@/lib/core/contracts";

export const WONDERGUARD_EXIT_CODES = Object.freeze({
  CLEAN: 0,
  FINDINGS: 1,
  USAGE: 2,
  INTERNAL: 3,
} as const);

export const WONDERGUARD_VERSION = packageJson.version;
export const RUNTIME_STATE_FILENAME = "runtime-state.json";
export const STATUS_SCHEMA_VERSION = "1.0.0" as const;

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly cwd: string;
}

export interface WonderGuardCliOptions {
  readonly doctorRunner?: DoctorProbeRunner;
  readonly now?: Date;
  /** Injected stdin for `scan-text`; production reads file descriptor 0. */
  readonly readStdin?: () => string;
  /** Injected clipboard source for `watch`; production uses `wg-helper.exe`. */
  readonly clipboardPoller?: ClipboardPoller;
}

export interface StatusModuleRow {
  readonly id: GuardModuleId;
  readonly title: string;
  readonly state: ModuleOperationalState;
  readonly label: string;
}

export interface StatusReport {
  readonly schemaVersion: typeof STATUS_SCHEMA_VERSION;
  readonly generatedAt: string;
  readonly modules: readonly StatusModuleRow[];
}

export const HELP_TEXT = [
  "wonderguard <command> [options]",
  "",
  "Wonder Guard checks what arrives on your PC and stops what should not run.",
  "",
  "Commands:",
  "  status                 Show what each of the five checks is doing",
  "  doctor                 Check this PC for anything Wonder Guard needs",
  "  migrate                Move old .slopguard project data to .wonderguard",
  "  uninstall --dry-run    List what uninstall would remove, without removing it",
  "  slop <command>         Run an Apps & Code check (check, audit, scan-staged,",
  "                         install-hook, ui)",
  "  scan-text              Check text piped in on standard input",
  "  inspect-url <url>      Check one copied web address",
  "  watch --module clip    Watch the clipboard for risky copied text",
  "",
  "Options:",
    "  --json                 Print one structured result instead of text",
  "  --once                 For watch: check once and exit",
  "  --duration-ms <ms>     For watch: how long to keep watching",
  "  --sarif                Reserved for findings reports; no command emits one yet",
  "  --version              Print the version",
  "  -h, --help             Show this help",
].join("\n");

const SANDBOX_HINT =
  "This build only reports what uninstall would do. Add --dry-run to run the safe check.";

const DOCTOR_STATUS_LABELS: Readonly<Record<DoctorCheckStatus, string>> = Object.freeze({
  ok: "Fine",
  warning: "For your attention",
  problem: "Action Needed",
  unavailable: "Not checked here",
});

export function createProcessCliIo(): CliIo {
  return {
    stdout: safeWriteStdout,
    stderr: safeWriteStderr,
    env: process.env,
    cwd: process.cwd(),
  };
}

function usage(io: CliIo, message: string): number {
  io.stderr(`wonderguard: ${message}\n`);

  return WONDERGUARD_EXIT_CODES.USAGE;
}

function readRuntimeStates(
  env: Readonly<Record<string, string | undefined>>,
): Readonly<Record<GuardModuleId, ModuleOperationalState>> | null {
  const path = win32.join(getWonderGuardHomeDir(env), RUNTIME_STATE_FILENAME);

  if (!existsSync(path)) {
    return null;
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;

    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    const states = (parsed as { moduleStates?: unknown }).moduleStates;

    if (typeof states !== "object" || states === null) {
      return null;
    }

    const result: Partial<Record<GuardModuleId, ModuleOperationalState>> = {};

    for (const moduleId of ALL_GUARD_MODULES) {
      const candidate = (states as Record<string, unknown>)[moduleId];

      if (
        typeof candidate === "string" &&
        MODULE_OPERATIONAL_STATES.includes(candidate as ModuleOperationalState)
      ) {
        result[moduleId] = candidate as ModuleOperationalState;
      }
    }

    return result as Readonly<Record<GuardModuleId, ModuleOperationalState>>;
  } catch {
    return null;
  }
}

function buildStatusReport(
  env: Readonly<Record<string, string | undefined>>,
  now: Date,
): StatusReport {
  const stored = readRuntimeStates(env);

  return {
    schemaVersion: STATUS_SCHEMA_VERSION,
    generatedAt: now.toISOString(),
    modules: ALL_GUARD_MODULES.map((moduleId) => {
      const fallback: ModuleOperationalState =
        moduleId === "slop" ? "ready_to_check" : "not_checked_yet";
      const state = stored?.[moduleId] ?? fallback;

      return {
        id: moduleId,
        title: MODULE_PLAIN_METADATA[moduleId].title,
        state,
        label: MODULE_STATE_LABELS[state],
      };
    }),
  };
}

function printStatus(io: CliIo, report: StatusReport): void {
  const width = Math.max(...report.modules.map((module) => module.title.length));

  io.stdout(
    [
      "Wonder Guard status",
      "",
      ...report.modules.map(
        (module) => `${module.title.padEnd(width)}  ${MODULE_STATE_LABELS[module.state]}`,
      ),
      "",
      'Run "wonderguard doctor" to check this PC\'s setup.',
      "",
    ].join("\n"),
  );
}

function printMigration(io: CliIo, result: MigrationResult): void {
  const totalBytes = result.files.reduce((sum, file) => sum + file.bytes, 0);
  const header = ["Moving old project data", "", `Old folder:  ${result.legacyDir}`, `New folder:  ${result.targetDir}`, `Files:       ${result.files.length} (${totalBytes} bytes)`];

  if (result.files.length > 0) {
    header.push("", ...result.files.map((file) => `  - ${file.relativePath} (${file.bytes} bytes)`));
  }

  const endings: Record<MigrationResult["status"], readonly string[]> = {
    nothing_to_migrate: ["", "No old project data was found. Nothing to do."],
    already_migrated: ["", "Already moved. Nothing to do."],
    dry_run: ["", "This was a dry run. Nothing was changed."],
    migrated: [
      "",
      result.legacyRemoved
        ? "Every copied file matched. The old folder was removed."
        : "Every copied file matched. The old folder was kept.",
    ],
    hash_mismatch: [
      "",
      "The copies did not match the originals. The old folder was left untouched.",
    ],
  };

  io.stdout(`${[...header, ...endings[result.status], ""].join("\n")}`);
}

function printPlan(io: CliIo, plan: UninstallPlan): void {
  const lines = ["Uninstall check (dry run)", ""];

  if (plan.total === 0) {
    lines.push("Wonder Guard has not recorded anything it created on this PC.");
  } else {
    lines.push(`Wonder Guard would remove ${plan.total} thing${plan.total === 1 ? "" : "s"}:`);
    lines.push(...plan.items.map((item) => `  - ${item.path} — ${item.action}`));
  }

  lines.push("", "Nothing was removed.");

  io.stdout(`${lines.join("\n")}\n`);
}

function printDoctor(io: CliIo, report: DoctorReport): void {
  const lines = ["Wonder Guard doctor", ""];

  for (const check of report.checks) {
    lines.push(`${DOCTOR_STATUS_LABELS[check.status].padEnd(18)} ${check.title}`);
    lines.push(`${" ".repeat(19)}${check.summary}`);

    if (check.action !== null) {
      lines.push(`${" ".repeat(19)}Next: ${check.action}`);
    }

    lines.push("");
  }

  const problems = report.checks.filter((check) => check.status === "problem").length;

  lines.push(
    problems === 0
      ? "No problems found."
      : `${problems} thing${problems === 1 ? "" : "s"} need${problems === 1 ? "s" : ""} your attention.`,
  );

  io.stdout(`${lines.join("\n")}\n`);
}

const SEVERITY_LABELS: Readonly<Record<FindingSeverity, string>> = Object.freeze({
  critical: "Urgent",
  high: "Important",
  medium: "Worth a look",
  low: "Minor",
  info: "For information",
});

function printClipFindings(io: CliIo, heading: string, findings: readonly Finding[]): void {
  const lines = [heading, ""];

  if (findings.length === 0) {
    lines.push("No problems found.");
  } else {
    for (const finding of findings) {
      lines.push(`${SEVERITY_LABELS[finding.severity]}  ${finding.title}`);
      lines.push(`  ${finding.summary}`);
      lines.push(`  Next: ${finding.recommendedAction}`);
      lines.push("");
    }
  }

  io.stdout(`${lines.join("\n")}\n`);
}

function readProcessStdin(): string {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function rejectExtraArgs(io: CliIo, command: string, args: readonly string[]): number | null {
  if (args.length === 0) {
    return null;
  }

  return usage(io, `"${command}" does not take extra arguments`);
}

function runScanText(
  io: CliIo,
  json: boolean,
  options: WonderGuardCliOptions,
): number {
  const text = (options.readStdin ?? readProcessStdin)();

  if (text.length === 0) {
    return usage(io, "scan-text needs text on standard input; the input was empty");
  }

  try {
    const result = scanClipboardText(text, { now: options.now });

    if (json) {
      io.stdout(
        `${JSON.stringify(
          {
            ok: result.ok,
            module: result.module,
            normalizedText: result.normalizedText,
            findings: result.findings,
          },
          null,
          2,
        )}\n`,
      );
    } else {
      printClipFindings(io, "Copy & Paste text check", result.findings);
    }

    return result.ok ? WONDERGUARD_EXIT_CODES.CLEAN : WONDERGUARD_EXIT_CODES.FINDINGS;
  } catch (error) {
    if (error instanceof ClipInputTooLargeError) {
      return usage(io, error.message);
    }

    throw error;
  }
}

function runInspectUrl(
  io: CliIo,
  rawUrl: string,
  json: boolean,
  now: Date,
): number {
  try {
    const result = inspectClipboardUrl(rawUrl, { now });

    if (json) {
      io.stdout(
        `${JSON.stringify(
          {
            ok: result.ok,
            module: result.module,
            normalizedUrl: result.normalizedUrl,
            host: result.host,
            findings: result.findings,
          },
          null,
          2,
        )}\n`,
      );
    } else {
      printClipFindings(io, "Copy & Paste link check", result.findings);
    }

    return result.ok ? WONDERGUARD_EXIT_CODES.CLEAN : WONDERGUARD_EXIT_CODES.FINDINGS;
  } catch (error) {
    if (error instanceof InvalidUrlError) {
      return usage(io, error.message);
    }

    throw error;
  }
}

async function runWatch(
  io: CliIo,
  json: boolean,
  options: WonderGuardCliOptions,
  moduleId: string,
  once: boolean,
  rawDurationMs: string | undefined,
): Promise<number> {
  if (moduleId !== "clip") {
    return usage(io, 'watch currently supports only "--module clip"');
  }

  let durationMs: number | undefined;

  if (rawDurationMs !== undefined) {
    if (!/^\d+$/.test(rawDurationMs)) {
      return usage(io, "--duration-ms must be a whole number of milliseconds");
    }

    durationMs = Number.parseInt(rawDurationMs, 10);
  }

  const result = await runClipboardWatch({
    once,
    durationMs,
    homeDir: getWonderGuardHomeDir(io.env),
    poller: options.clipboardPoller,
  });

  if (json) {
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    printClipFindings(io, "Copy & Paste clipboard watch", result.findings);
  }

  return result.findings.length === 0
    ? WONDERGUARD_EXIT_CODES.CLEAN
    : WONDERGUARD_EXIT_CODES.FINDINGS;
}

function runStatus(io: CliIo, json: boolean, now: Date): number {
  const report = buildStatusReport(io.env, now);

  if (json) {
    io.stdout(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    printStatus(io, report);
  }

  return report.modules.some((module) => module.state === "action_needed")
    ? WONDERGUARD_EXIT_CODES.FINDINGS
    : WONDERGUARD_EXIT_CODES.CLEAN;
}

async function runDoctor(
  io: CliIo,
  json: boolean,
  options: WonderGuardCliOptions,
): Promise<number> {
  const report = await runDoctorDiagnostics({
    env: io.env,
    runner: options.doctorRunner,
    now: options.now,
  });

  if (json) {
    io.stdout(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    printDoctor(io, report);
  }

  return report.healthy ? WONDERGUARD_EXIT_CODES.CLEAN : WONDERGUARD_EXIT_CODES.FINDINGS;
}

function runMigrate(
  io: CliIo,
  projectDir: string,
  json: boolean,
  dryRun: boolean,
  keepLegacy: boolean,
): number {
  if (!existsSync(projectDir) || !statSync(projectDir).isDirectory()) {
    return usage(io, `--project must be an existing folder: ${projectDir}`);
  }

  const result = migrateLegacySlopguardDir(projectDir, { dryRun, keepLegacy });

  if (json) {
    io.stdout(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    printMigration(io, result);
  }

  return result.status === "hash_mismatch"
    ? WONDERGUARD_EXIT_CODES.FINDINGS
    : WONDERGUARD_EXIT_CODES.CLEAN;
}

function runUninstall(io: CliIo, json: boolean, dryRun: boolean): number {
  const plan = buildUninstallPlan(readInstallManifest(io.env));

  if (json) {
    io.stdout(`${JSON.stringify(plan, null, 2)}\n`);
  } else {
    printPlan(io, plan);
  }

  if (!dryRun) {
    return usage(io, SANDBOX_HINT);
  }

  return WONDERGUARD_EXIT_CODES.CLEAN;
}

async function dispatch(
  argv: readonly string[],
  io: CliIo,
  options: WonderGuardCliOptions,
): Promise<number> {
  if (argv[0] === "slop") {
    return runSlopguardCli(argv.slice(1));
  }

  let parsed;

  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        json: { type: "boolean" },
        sarif: { type: "boolean" },
        help: { type: "boolean", short: "h" },
        version: { type: "boolean" },
        project: { type: "string" },
        "dry-run": { type: "boolean" },
        "keep-legacy": { type: "boolean" },
        module: { type: "string" },
        once: { type: "boolean" },
        "duration-ms": { type: "string" },
      },
    });
  } catch (error) {
    return usage(io, error instanceof Error ? error.message : "the arguments could not be read");
  }

  const { values, positionals } = parsed;

  if (values.help === true) {
    io.stdout(`${HELP_TEXT}\n`);
    return WONDERGUARD_EXIT_CODES.CLEAN;
  }

  if (values.version === true) {
    io.stdout(`wonderguard ${WONDERGUARD_VERSION}\n`);
    return WONDERGUARD_EXIT_CODES.CLEAN;
  }

  if (values.sarif === true) {
    return usage(io, "No command in this build produces a findings report as SARIF yet.");
  }

  const command = positionals[0];

  if (command === undefined) {
    return usage(io, 'a command is required; run "wonderguard --help"');
  }

  const args = positionals.slice(1);
  const json = values.json === true;
  const now = options.now ?? new Date();

  switch (command) {
    case "status":
      return rejectExtraArgs(io, command, args) ?? runStatus(io, json, now);
    case "doctor":
      return rejectExtraArgs(io, command, args) ?? (await runDoctor(io, json, options));
    case "migrate":
      return (
        rejectExtraArgs(io, command, args) ??
        runMigrate(
          io,
          values.project ?? io.cwd,
          json,
          values["dry-run"] === true,
          values["keep-legacy"] === true,
        )
      );
    case "uninstall":
      return rejectExtraArgs(io, command, args) ?? runUninstall(io, json, values["dry-run"] === true);
    case "scan-text":
      return rejectExtraArgs(io, command, args) ?? runScanText(io, json, options);
    case "inspect-url": {
      const extra = rejectExtraArgs(io, command, args.slice(1));

      if (extra !== null) {
        return extra;
      }

      const rawUrl = args[0];

      return rawUrl === undefined
        ? usage(io, "inspect-url needs one web address")
        : runInspectUrl(io, rawUrl, json, now);
    }
    case "watch":
      return (
        rejectExtraArgs(io, command, args) ??
        (await runWatch(
          io,
          json,
          options,
          values.module ?? "clip",
          values.once === true,
          values["duration-ms"],
        ))
      );
    default:
      return usage(io, `unknown command "${command}"; run "wonderguard --help"`);
  }
}

export async function runWonderGuardCli(
  argv: readonly string[],
  io: CliIo = createProcessCliIo(),
  options: WonderGuardCliOptions = {},
): Promise<number> {
  try {
    return await dispatch(argv, io, options);
  } catch (error) {
    io.stderr(`wonderguard: ${error instanceof Error ? error.message : "unexpected failure"}\n`);

    return WONDERGUARD_EXIT_CODES.INTERNAL;
  }
}

if (isDirectExecution(import.meta.url)) {
  runWonderGuardCli(process.argv.slice(2))
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error: unknown) => {
      safeWriteStderr(
        `wonderguard: ${error instanceof Error ? error.message : "unexpected failure"}\n`,
      );
      process.exitCode = WONDERGUARD_EXIT_CODES.INTERNAL;
    });
}
