/**
 * `pre-commit` hook installation.
 *
 * The script is POSIX `sh`, LF-terminated and 0755. It prefers the toolchain
 * that installed it (absolute node + tsx + CLI paths, with
 * `TSX_TSCONFIG_PATH` pinned) so the hook still works from a worktree or a
 * submodule whose working directory has no `node_modules`, then falls back to
 * the local binary and finally to `npx`.
 */

import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  HOOK_FILE_MODE,
  PRE_COMMIT_HOOK_FILENAME,
  SLOPGUARD_HOOK_MARKER,
} from "@/lib/constants/security";

const MODULE_DIRECTORY = dirname(fileURLToPath(import.meta.url));

const PACKAGE_ROOT = resolve(MODULE_DIRECTORY, "..", "..", "..");

const CLI_ENTRY_PATH = join(PACKAGE_ROOT, "src", "cli", "index.ts");

const TSX_CLI_PATH = join(PACKAGE_ROOT, "node_modules", "tsx", "dist", "cli.mjs");

const TSCONFIG_PATH = join(PACKAGE_ROOT, "tsconfig.json");

const GIT_DIRECTORY_NAME = ".git";

const GITDIR_POINTER_PREFIX = "gitdir:";

const HOOKS_DIRECTORY_NAME = "hooks";

export interface HookInstallOptions {
  repoRoot?: string;
  force?: boolean;
}

export interface HookInstallResult {
  hookPath: string;
  overwritten: boolean;
}

export class HookInstallError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HookInstallError";
  }
}

/**
 * POSIX single-quoted absolute path: forward slashes, and an embedded `'`
 * written as `'\''`. Spaces, `$`, `"` and `(` in `C:\Program Files\nodejs`
 * are all literal, and no character can end the quoting early.
 */
function toShellPath(target: string): string {
  return `'${target.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`;
}

function resolveGitDirectory(repoRoot: string): string {
  const dotGit = join(repoRoot, GIT_DIRECTORY_NAME);

  if (existsSync(dotGit) && statSync(dotGit).isDirectory()) {
    return dotGit;
  }

  if (existsSync(dotGit) && statSync(dotGit).isFile()) {
    const pointer = readFileSync(dotGit, "utf8").trim();

    if (pointer.startsWith(GITDIR_POINTER_PREFIX)) {
      const target = pointer.slice(GITDIR_POINTER_PREFIX.length).trim();
      const resolved = isAbsolute(target) ? target : resolve(repoRoot, target);

      if (existsSync(resolved) && statSync(resolved).isDirectory()) {
        return resolved;
      }
    }
  }

  throw new HookInstallError(`no git repository was found at ${repoRoot}`);
}

const PACKAGE_MANIFEST_FILENAME = "package.json";

function buildHookScript(): string {
  return [
    "#!/usr/bin/env sh",
    `# ${SLOPGUARD_HOOK_MARKER}. Bypass once with: git commit --no-verify`,
    "# Installed by `slopguard install-hook`; run it again to refresh this file.",
    "# Blocks staged secrets, and audits a staged package.json for slopsquatted add-ons.",
    "",
    `NODE_BIN=${toShellPath(process.execPath)}`,
    `TSX_CLI=${toShellPath(TSX_CLI_PATH)}`,
    `SLOPGUARD_CLI=${toShellPath(CLI_ENTRY_PATH)}`,
    `SLOPGUARD_TSCONFIG=${toShellPath(TSCONFIG_PATH)}`,
    "",
    'if [ -f "$SLOPGUARD_TSCONFIG" ]; then',
    '  TSX_TSCONFIG_PATH="$SLOPGUARD_TSCONFIG"',
    "  export TSX_TSCONFIG_PATH",
    "fi",
    "",
    "slopguard_run() {",
    '  if [ -f "$TSX_CLI" ] && [ -f "$SLOPGUARD_CLI" ]; then',
    '    "$NODE_BIN" "$TSX_CLI" "$SLOPGUARD_CLI" "$@"',
    "    return $?",
    "  fi",
    "  if [ -x node_modules/.bin/tsx ] && [ -f src/cli/index.ts ]; then",
    '    node_modules/.bin/tsx src/cli/index.ts "$@"',
    "    return $?",
    "  fi",
    '  npx --no-install tsx src/cli/index.ts "$@"',
    "}",
    "",
    "slopguard_run scan-staged || exit $?",
    "",
    `# A commit that stages ${PACKAGE_MANIFEST_FILENAME} is audited against the real registry, so a`,
    "# slopsquatted dependency is refused before it can ever leave this machine.",
    `if git diff --cached --name-only | grep -qF '${PACKAGE_MANIFEST_FILENAME}'; then`,
    `  slopguard_run audit --manifest ${PACKAGE_MANIFEST_FILENAME} || exit $?`,
    "fi",
    "",
    "exit 0",
    "",
  ].join("\n");
}

/**
 * Write `.git/hooks/pre-commit`.
 *
 * An existing hook that was not written by SlopGuard is left untouched unless
 * `force` is set; a SlopGuard hook is always refreshed.
 */
export function installPreCommitHook(options: HookInstallOptions = {}): HookInstallResult {
  const repoRoot = resolve(options.repoRoot ?? process.cwd());
  const force = options.force === true;

  if (!existsSync(repoRoot) || !statSync(repoRoot).isDirectory()) {
    throw new HookInstallError(`the repository root ${repoRoot} is not a directory`);
  }

  const hooksDirectory = join(resolveGitDirectory(repoRoot), HOOKS_DIRECTORY_NAME);
  const hookPath = join(hooksDirectory, PRE_COMMIT_HOOK_FILENAME);

  const existing = existsSync(hookPath) ? readFileSync(hookPath, "utf8") : null;

  if (existing !== null && !existing.includes(SLOPGUARD_HOOK_MARKER) && !force) {
    throw new HookInstallError(
      `an unrelated pre-commit hook already exists at ${hookPath}; re-run with --force to replace it`,
    );
  }

  mkdirSync(hooksDirectory, { recursive: true });
  writeFileSync(hookPath, buildHookScript(), { encoding: "utf8", mode: HOOK_FILE_MODE });
  chmodSync(hookPath, HOOK_FILE_MODE);

  return { hookPath, overwritten: existing !== null };
}
