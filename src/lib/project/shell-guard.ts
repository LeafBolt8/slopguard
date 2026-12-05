/**
 * System-wide `npm install` interceptor.
 *
 * A pre-commit hook only sees what has already been written. This guard catches
 * the risky install *before* npm runs: it installs a small shell function into
 * the developer's Git Bash and PowerShell profiles that intercepts
 * `npm install`, `npm i`, `npm add` and the common `npm isntall` typo, asks
 * SlopGuard's own `check` command about every package argument, and refuses to
 * call the real npm when the check exits `1`.
 *
 * The installed block is wrapped in marker comments, so a re-run refreshes it in
 * place instead of appending a second copy, and removing the block is all it
 * takes to turn the interceptor off. Nothing here runs or evaluates user input;
 * the package root is resolved from this module's own location.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import {
  BASH_PROFILE_FILENAME,
  NPM_INSTALL_SUBCOMMANDS,
  POWERSHELL_PROFILE_RELATIVE_PATHS,
  SHELL_GUARD_MARKER_END,
  SHELL_GUARD_MARKER_START,
} from "@/lib/constants/security";
import { PACKAGE_ROOT } from "@/lib/ui/ui-server";
import { replaceMarkedBlock } from "@/lib/project/marked-block";

const CLI_ENTRY_RELATIVE_PATH = ["src", "cli", "index.ts"] as const;
const TSCONFIG_RELATIVE_PATH = "tsconfig.json";

export interface ShellNpmGuardOptions {
  /** Injected by unit tests; the real install always uses the user's home. */
  homeDir?: string;
  /** Injected by unit tests; defaults to the two Windows PowerShell profiles. */
  psProfilePaths?: readonly string[];
}

export interface ShellNpmGuardFileStatus {
  path: string;
  installed: boolean;
}

export interface ShellNpmGuardStatus {
  bashProfilePath: string;
  bashInstalled: boolean;
  powershellProfiles: ShellNpmGuardFileStatus[];
  installed: boolean;
}

export interface ShellNpmGuardInstallResult extends ShellNpmGuardStatus {
  /** Only the files this run actually wrote; empty when everything was current. */
  writtenPaths: string[];
}

/** POSIX single-quoted path, so `C:/Program Files` stays one literal word. */
function toShellPath(target: string): string {
  return `'${target.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`;
}

function fileTargets(options: ShellNpmGuardOptions): {
  bashProfilePath: string;
  powershellProfilePaths: string[];
} {
  const home = options.homeDir ?? homedir();
  const powershellProfilePaths =
    options.psProfilePaths === undefined
      ? POWERSHELL_PROFILE_RELATIVE_PATHS.map((relativePath) => join(home, ...relativePath.split("/")))
      : [...options.psProfilePaths];

  return { bashProfilePath: join(home, BASH_PROFILE_FILENAME), powershellProfilePaths };
}

function buildBashBlock(): string {
  const cliPath = toShellPath(join(PACKAGE_ROOT, ...CLI_ENTRY_RELATIVE_PATH));
  const tsconfigPath = toShellPath(join(PACKAGE_ROOT, TSCONFIG_RELATIVE_PATH));
  const installSubcommands = NPM_INSTALL_SUBCOMMANDS.join("|");

  return [
    SHELL_GUARD_MARKER_START,
    "# SlopGuard checks packages before `npm install` runs. Delete this block to turn it off.",
    "npm() (",
    '  if [ "$#" -eq 0 ]; then',
    "    command npm",
    "    return $?",
    "  fi",
    '  case "$1" in',
    `    ${installSubcommands})`,
    '      __slopguard_packages=""',
    "      __slopguard_index=0",
    '      for __slopguard_argument in "$@"; do',
    "        __slopguard_index=$((__slopguard_index + 1))",
    '        if [ "$__slopguard_index" -eq 1 ]; then',
    "          continue",
    "        fi",
    '        case "$__slopguard_argument" in',
    "          -*|.*|/*) continue ;;",
    "        esac",
    '        __slopguard_packages="$__slopguard_packages $__slopguard_argument"',
    "      done",
    '      if [ -n "$__slopguard_packages" ]; then',
    `        TSX_TSCONFIG_PATH=${tsconfigPath} npx --no-install tsx ${cliPath} check $__slopguard_packages --json >/dev/null 2>&1`,
    '        if [ "$?" -eq 1 ]; then',
    '          echo "[SlopGuard] Blocked risky package install:$__slopguard_packages" >&2',
    `          echo "[SlopGuard] Run: npx tsx ${cliPath} check $__slopguard_packages" >&2`,
    "          return 1",
    "        fi",
    "      fi",
    '      command npm "$@"',
    "      return $?",
    "      ;;",
    "  esac",
    '  command npm "$@"',
    ")",
    SHELL_GUARD_MARKER_END,
  ].join("\n");
}

function buildPowerShellBlock(): string {
  const cliPath = toShellPath(join(PACKAGE_ROOT, ...CLI_ENTRY_RELATIVE_PATH));
  const tsconfigPath = toShellPath(join(PACKAGE_ROOT, TSCONFIG_RELATIVE_PATH));
  const installSubcommands = NPM_INSTALL_SUBCOMMANDS.map((name) => `'${name}'`).join(", ");

  return [
    SHELL_GUARD_MARKER_START,
    "# SlopGuard checks packages before `npm install` runs. Delete this block to turn it off.",
    "function npm {",
    `  if ($args.Count -gt 0 -and @(${installSubcommands}) -contains [string]$args[0]) {`,
    "    $slopguardPackages = @()",
    "    for ($slopguardIndex = 1; $slopguardIndex -lt $args.Count; $slopguardIndex++) {",
    "      $slopguardArgument = [string]$args[$slopguardIndex]",
    "      if ($slopguardArgument.StartsWith('-') -or $slopguardArgument.StartsWith('.') -or $slopguardArgument.StartsWith('/')) { continue }",
    "      $slopguardPackages += $slopguardArgument",
    "    }",
    "    if ($slopguardPackages.Count -gt 0) {",
    `      $env:TSX_TSCONFIG_PATH = ${tsconfigPath}`,
    `      & npx --no-install tsx ${cliPath} check @slopguardPackages --json *> $null`,
    "      $slopguardStatus = $LASTEXITCODE",
    "      Remove-Item Env:\\TSX_TSCONFIG_PATH -ErrorAction SilentlyContinue",
    "      if ($slopguardStatus -eq 1) {",
    '        Write-Error "[SlopGuard] Blocked risky package install: $($slopguardPackages -join \' \')"',
    "        return",
    "      }",
    "    }",
    "  }",
    "  $slopguardNpm = Get-Command npm.cmd -CommandType Application -ErrorAction SilentlyContinue",
    "  if ($null -eq $slopguardNpm) { $slopguardNpm = Get-Command npm -CommandType Application -ErrorAction Stop }",
    "  & $slopguardNpm.Source @args",
    "}",
    SHELL_GUARD_MARKER_END,
  ].join("\n");
}

function fileHasBlock(target: string): boolean {
  if (!existsSync(target)) {
    return false;
  }

  const source = readFileSync(target, "utf8");
  const start = source.indexOf(SHELL_GUARD_MARKER_START);
  const end = source.indexOf(SHELL_GUARD_MARKER_END);

  return start !== -1 && end > start;
}

function applyBlock(target: string, block: string): boolean {
  const source = existsSync(target) ? readFileSync(target, "utf8") : "";
  const { content, changed } = replaceMarkedBlock(
    source,
    block,
    SHELL_GUARD_MARKER_START,
    SHELL_GUARD_MARKER_END,
  );

  if (!changed) {
    return false;
  }

  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content, { encoding: "utf8" });

  return true;
}

/** Which terminal profiles already carry the interceptor block. */
export function getShellNpmGuardStatus(options: ShellNpmGuardOptions = {}): ShellNpmGuardStatus {
  const { bashProfilePath, powershellProfilePaths } = fileTargets(options);
  const bashInstalled = fileHasBlock(bashProfilePath);
  const powershellProfiles = powershellProfilePaths.map((path) => ({
    path,
    installed: fileHasBlock(path),
  }));

  return {
    bashProfilePath,
    bashInstalled,
    powershellProfiles,
    installed: bashInstalled || powershellProfiles.some((profile) => profile.installed),
  };
}

/**
 * Install (or refresh) the interceptor in the Git Bash profile and both Windows
 * PowerShell profiles. A second run with nothing changed writes no file.
 */
export function installShellNpmGuard(
  options: ShellNpmGuardOptions = {},
): ShellNpmGuardInstallResult {
  const { bashProfilePath, powershellProfilePaths } = fileTargets(options);
  const writtenPaths: string[] = [];
  const bashBlock = buildBashBlock();
  const powershellBlock = buildPowerShellBlock();

  if (applyBlock(bashProfilePath, bashBlock)) {
    writtenPaths.push(bashProfilePath);
  }

  for (const path of powershellProfilePaths) {
    if (applyBlock(path, powershellBlock)) {
      writtenPaths.push(path);
    }
  }

  return { ...getShellNpmGuardStatus(options), writtenPaths };
}
