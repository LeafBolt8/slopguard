#!/usr/bin/env node
/**
 * SlopGuard CLI.
 *
 * `check` and `audit` score packages; `scan-staged` gates the git index;
 * `install-hook` writes the pre-commit hook. `--json` writes exactly one JSON
 * document to stdout and pushes every diagnostic to stderr. Exit codes are
 * 0 (pass), 1 (policy violation) and 2 (runtime error). No path prints a stack
 * trace.
 */

import { parseArgs } from "node:util";

import { isDirectExecution } from "@/cli/entrypoint";
import { AUDIT_SCHEMA_VERSION, EXIT_CODES, MOCK_REGISTRY_REFERENCE_DATE } from "@/lib/constants/security";
import { safeWriteStderr, safeWriteStdout } from "@/lib/core/terminal-sanitizer";
import { runStagedSecretScan } from "@/lib/secrets/git-gatekeeper";
import { installPreCommitHook } from "@/lib/secrets/hook-installer";
import {
  openLoopbackBrowser,
  resolveOpenBrowser,
  resolveUiPort,
  startUiServer,
  waitForUiServer,
  waitForUiReady,
} from "@/lib/ui/ui-server";
import {
  createLiveRegistryClient,
  createMockRegistryClient,
} from "@/lib/supply-chain/registry-client";
import {
  DEFAULT_MANIFEST_FILENAME,
  readManifestDependencies,
  runSupplyChainScan,
} from "@/lib/supply-chain/scanner";
import type {
  SecretScanRecord,
  SecretScanReport,
  SupplyChainScanReport,
} from "@/types/slopguard";

const KNOWN_COMMANDS: readonly string[] = [
  "check",
  "audit",
  "scan-staged",
  "install-hook",
  "ui",
];

const HELP_TEXT = [
  "slopguard <command> [options]",
  "",
  "Commands:",
  "  check <pkg...>      Score one or more package names",
  "  audit               Score every dependency in a manifest",
  "  scan-staged         Block staged secret files and staged secret lines",
  "  install-hook        Write the .git/hooks/pre-commit gatekeeper",
  "  ui                  Serve the local dashboard on 127.0.0.1",
  "",
  "Options:",
  "  --offline           Use the deterministic mock registry (no network)",
  "  --json              Emit a single JSON document on stdout",
  "  --manifest <path>   Manifest to audit (default: package.json)",
  "  --force             Replace an unrelated pre-commit hook",
  "  --port <number>     Dashboard port (default: 3011)",
  "  --no-open            Do not open the dashboard in the default browser",
  "  -h, --help          Show this help",
].join("\n");

const SIGNAL_SEPARATOR = ",";
const COLUMN_SEPARATOR = "  ";
const NO_SIGNALS = "-";
const NO_FINDINGS = "No staged secrets or blocked files found.";

function writeError(message: string): void {
  safeWriteStderr(`slopguard: ${message}\n`);
}

function renderTable(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  const widths = headers.map((header, index) =>
    rows.reduce((widest, row) => Math.max(widest, (row[index] ?? "").length), header.length),
  );

  const renderRow = (cells: readonly string[]): string =>
    cells
      .map((cell, index) => cell.padEnd(widths[index] ?? 0))
      .join(COLUMN_SEPARATOR)
      .trimEnd();

  return [renderRow(headers), ...rows.map(renderRow)].join("\n");
}

function formatSupplyChainTable(report: SupplyChainScanReport): string {
  const rows = report.results.map((result) => [
    result.packageName,
    String(result.score),
    result.severity,
    result.blocked ? "yes" : "no",
    result.signals.length === 0
      ? NO_SIGNALS
      : result.signals.map((signal) => `${signal.code}(+${signal.weight})`).join(SIGNAL_SEPARATOR),
  ]);

  return renderTable(["PACKAGE", "SCORE", "SEVERITY", "BLOCKED", "SIGNALS"], rows);
}

function emitSupplyChain(report: SupplyChainScanReport, json: boolean): void {
  for (const rejection of report.rejected) {
    writeError(`rejected ${JSON.stringify(rejection.packageName)}: ${rejection.reason}`);
  }

  if (json) {
    safeWriteStdout(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }

  if (report.results.length === 0) {
    safeWriteStdout("No packages were scored.\n");
  } else {
    safeWriteStdout(`${formatSupplyChainTable(report)}\n`);
  }

  const { summary } = report;
  writeError(
    `${summary.scanned} package(s) scored, ${summary.blocked} blocked, highest score ${summary.highestScore}`,
  );
}

function buildSecretReport(
  record: SecretScanRecord,
  truncatedLines: number,
  exitCode: number,
): SecretScanReport {
  return {
    schemaVersion: AUDIT_SCHEMA_VERSION,
    command: "scan-staged",
    stagedFileCount: record.stagedFileCount,
    blockedFiles: record.blockedFiles,
    findings: record.findings,
    summary: {
      findings: record.findings.length,
      blockedFiles: record.blockedFiles.length,
      truncatedLines,
    },
    blocked: record.blocked,
    exitCode,
  };
}

function emitSecretScan(report: SecretScanReport, json: boolean): void {
  if (json) {
    safeWriteStdout(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }

  if (report.findings.length === 0) {
    safeWriteStdout(`${NO_FINDINGS}\n`);
  } else {
    const rows = report.findings.map((finding) => [
      finding.ruleId,
      finding.file,
      String(finding.line),
      finding.preview,
    ]);

    safeWriteStdout(`${renderTable(["RULE", "FILE", "LINE", "PREVIEW"], rows)}\n`);
  }

  for (const blockedFile of report.blockedFiles) {
    safeWriteStdout(`blocked file  ${blockedFile}\n`);
  }

  const { summary } = report;
  writeError(
    `${report.stagedFileCount} staged file(s), ${summary.findings} finding(s), ${summary.blockedFiles} blocked file(s)`,
  );
}

async function runCheck(
  packageNames: readonly string[],
  offline: boolean,
  json: boolean,
): Promise<number> {
  if (packageNames.length === 0) {
    writeError("check requires at least one package name");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const outcome = await runSupplyChainScan({
    source: "check",
    packageNames,
    repoRoot: process.cwd(),
    offline,
    client: offline ? createMockRegistryClient() : createLiveRegistryClient(),
    scoringNow: offline ? new Date(MOCK_REGISTRY_REFERENCE_DATE) : undefined,
  });

  emitSupplyChain(outcome.report, json);
  return outcome.report.exitCode;
}

async function runAudit(
  manifestPath: string,
  offline: boolean,
  json: boolean,
  hasExtraPositional: boolean,
): Promise<number> {
  if (hasExtraPositional) {
    writeError("audit takes no positional arguments; use --manifest");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const manifest = readManifestDependencies(manifestPath, process.cwd());

  if (!manifest.ok) {
    writeError(manifest.reason);
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const outcome = await runSupplyChainScan({
    source: "audit",
    packageNames: manifest.dependencies,
    repoRoot: process.cwd(),
    offline,
    client: offline ? createMockRegistryClient() : createLiveRegistryClient(),
    scoringNow: offline ? new Date(MOCK_REGISTRY_REFERENCE_DATE) : undefined,
  });

  emitSupplyChain(outcome.report, json);
  return outcome.report.exitCode;
}

function runScanStaged(json: boolean, hasExtraPositional: boolean): number {
  if (hasExtraPositional) {
    writeError("scan-staged takes no positional arguments");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const outcome = runStagedSecretScan();
  const report = buildSecretReport(outcome.record, outcome.truncatedLines, outcome.exitCode);

  emitSecretScan(report, json);
  return outcome.exitCode;
}

function runInstallHook(force: boolean, hasExtraPositional: boolean): number {
  if (hasExtraPositional) {
    writeError("install-hook takes no positional arguments");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const result = installPreCommitHook({ force });

  safeWriteStdout(`${result.hookPath}\n`);

  if (result.overwritten) {
    writeError(`replaced the existing hook at ${result.hookPath}`);
  }

  return EXIT_CODES.PASS;
}

/**
 * Serve the dashboard on loopback. The host is fixed, only the port is
 * configurable, and an invalid port fails before any process is spawned.
 */
async function runUi(
  rawPort: string | undefined,
  hasExtraPositional: boolean,
  open: boolean | undefined,
): Promise<number> {
  if (hasExtraPositional) {
    writeError("ui takes no positional arguments; use --port");
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const resolved = resolveUiPort(rawPort);

  if (!resolved.ok) {
    writeError(resolved.reason);
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const handle = startUiServer({ port: resolved.port });

  safeWriteStdout(`SlopGuard UI on ${handle.url}\n`);

  // Wait for the dashboard to answer before opening a browser on it, so the user
  // never sees a connection-refused flash on a cold start.
  const ready = await waitForUiReady(handle.url);

  if (!ready) {
    writeError("the dashboard has not answered yet; refresh the browser once it is up");
  }

  if (resolveOpenBrowser(open) && !openLoopbackBrowser(handle.url)) {
    writeError("the dashboard URL was not a loopback URL; no browser was opened");
  }

  return waitForUiServer(handle.child);
}

async function main(argv: readonly string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    strict: true,
    options: {
      offline: { type: "boolean" },
      json: { type: "boolean" },
      manifest: { type: "string" },
      force: { type: "boolean" },
      open: { type: "boolean" },
      port: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.help === true) {
    safeWriteStdout(`${HELP_TEXT}\n`);
    return EXIT_CODES.PASS;
  }

  const command = positionals[0];

  if (command === undefined) {
    writeError('a command is required; run "slopguard --help"');
    return EXIT_CODES.RUNTIME_ERROR;
  }

  if (!KNOWN_COMMANDS.includes(command)) {
    writeError(`unknown command "${command}"; run "slopguard --help"`);
    return EXIT_CODES.RUNTIME_ERROR;
  }

  const json = values.json === true;
  const offline = values.offline === true;
  const extra = positionals.length > 1;

  switch (command) {
    case "check":
      return runCheck(positionals.slice(1), offline, json);
    case "audit":
      return runAudit(values.manifest ?? DEFAULT_MANIFEST_FILENAME, offline, json, extra);
    case "scan-staged":
      return runScanStaged(json, extra);
    case "install-hook":
      return runInstallHook(values.force === true, extra);
    case "ui":
      return runUi(values.port, extra, values.open);
    default:
      writeError(`unknown command "${command}"; run "slopguard --help"`);
      return EXIT_CODES.RUNTIME_ERROR;
  }
}

/** The Module 1 runner, reused by `wonderguard slop ...` without a second parser. */
export { main as runSlopguardCli };

export const SLOPGUARD_DEPRECATION_NOTE =
  "Note: 'slopguard' is now part of 'wonderguard'. Use 'wonderguard slop ...' going forward.\n";

if (isDirectExecution(import.meta.url)) {
  safeWriteStderr(SLOPGUARD_DEPRECATION_NOTE);

  main(process.argv.slice(2))
    .then((exitCode) => {
      process.exitCode = exitCode;
    })
    .catch((error: unknown) => {
      writeError(error instanceof Error ? error.message : "unexpected failure");
      process.exitCode = EXIT_CODES.RUNTIME_ERROR;
    });
}
