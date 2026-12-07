/**
 * Copy-verify migration from `.slopguard/` to `.wonderguard/`.
 *
 * The old folder is the only copy of a project's scan history, so it is never
 * trusted to a plain `rename` or a `move`: every file is copied, re-read from
 * its new home, and compared by SHA-256 and byte length. The legacy folder is
 * removed only when all files matched, so an interrupted or hostile copy leaves
 * the original in place.
 */

import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";

export const LEGACY_PROJECT_DIR = ".slopguard";
export const MIGRATED_PROJECT_DIR = ".wonderguard";
export const MIGRATED_GITIGNORE_ENTRY = `${MIGRATED_PROJECT_DIR}/`;
export const GITIGNORE_FILENAME = ".gitignore";

export interface MigrationFileRecord {
  /** POSIX-style path relative to the legacy folder, so it is machine-independent. */
  readonly relativePath: string;
  readonly bytes: number;
  readonly sha256: string;
}

export type MigrationStatus =
  | "nothing_to_migrate"
  | "dry_run"
  | "migrated"
  | "already_migrated"
  | "hash_mismatch";

export interface MigrationOptions {
  readonly dryRun?: boolean;
  readonly keepLegacy?: boolean;
  /** Injected for a test that needs to simulate a bad copy. */
  readonly copyFile?: (source: string, destination: string) => void;
}

export interface MigrationResult {
  readonly status: MigrationStatus;
  readonly projectDir: string;
  readonly legacyDir: string;
  readonly targetDir: string;
  readonly files: readonly MigrationFileRecord[];
  readonly mismatchedFiles: readonly string[];
  readonly gitignoreUpdated: boolean;
  readonly legacyRemoved: boolean;
}

function toPosixPath(path: string): string {
  return path.split(sep).join("/");
}

function sha256Of(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function listRelativeFiles(root: string, current: string = root): readonly string[] {
  const found: string[] = [];

  for (const entry of readdirSync(current, { withFileTypes: true })) {
    const absolute = join(current, entry.name);

    if (entry.isSymbolicLink()) {
      // A link is not a file we own; following one could read outside the tree.
      continue;
    }

    if (entry.isDirectory()) {
      found.push(...listRelativeFiles(root, absolute));
      continue;
    }

    if (entry.isFile()) {
      found.push(toPosixPath(relative(root, absolute)));
    }
  }

  return found.sort();
}

function recordFor(root: string, relativePath: string): MigrationFileRecord {
  const absolute = join(root, ...relativePath.split("/"));

  return {
    relativePath,
    bytes: statSync(absolute).size,
    sha256: sha256Of(absolute),
  };
}

function gitignoreHasEntry(content: string): boolean {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .some((line) => line === MIGRATED_GITIGNORE_ENTRY || line === MIGRATED_PROJECT_DIR);
}

/**
 * Add `.wonderguard/` to the project `.gitignore`, creating the file with LF
 * endings when it does not exist. Returns `true` only when the file changed.
 */
export function ensureMigratedDirIgnored(projectDir: string): boolean {
  const gitignorePath = join(projectDir, GITIGNORE_FILENAME);

  if (!existsSync(gitignorePath)) {
    writeFileSync(gitignorePath, `${MIGRATED_GITIGNORE_ENTRY}\n`, "utf8");
    return true;
  }

  const content = readFileSync(gitignorePath, "utf8");

  if (gitignoreHasEntry(content)) {
    return false;
  }

  const separator = content.length === 0 || content.endsWith("\n") ? "" : "\n";

  writeFileSync(gitignorePath, `${content}${separator}${MIGRATED_GITIGNORE_ENTRY}\n`, "utf8");

  return true;
}

/**
 * Move a project's legacy state folder to its new name.
 *
 * A dry run only reads: it returns the exact file list, byte sizes and digests
 * and touches neither folder nor `.gitignore`.
 */
export function migrateLegacySlopguardDir(
  projectDir: string,
  options: MigrationOptions = {},
): MigrationResult {
  const legacyDir = join(projectDir, LEGACY_PROJECT_DIR);
  const targetDir = join(projectDir, MIGRATED_PROJECT_DIR);
  const base = {
    projectDir,
    legacyDir,
    targetDir,
    mismatchedFiles: [] as readonly string[],
    gitignoreUpdated: false,
    legacyRemoved: false,
  };

  if (!existsSync(legacyDir)) {
    return {
      ...base,
      status: existsSync(targetDir) ? "already_migrated" : "nothing_to_migrate",
      files: [],
    };
  }

  const files = listRelativeFiles(legacyDir).map((relativePath) =>
    recordFor(legacyDir, relativePath),
  );

  if (options.dryRun === true) {
    return { ...base, status: "dry_run", files };
  }

  const gitignoreUpdated = ensureMigratedDirIgnored(projectDir);
  const copyFile = options.copyFile ?? copyFileSync;
  const mismatchedFiles: string[] = [];

  mkdirSync(targetDir, { recursive: true });

  for (const file of files) {
    const source = join(legacyDir, ...file.relativePath.split("/"));
    const destination = join(targetDir, ...file.relativePath.split("/"));

    mkdirSync(dirname(destination), { recursive: true });
    copyFile(source, destination);

    const copied = recordFor(targetDir, file.relativePath);

    if (copied.sha256 !== file.sha256 || copied.bytes !== file.bytes) {
      mismatchedFiles.push(file.relativePath);
    }
  }

  if (mismatchedFiles.length > 0) {
    return {
      ...base,
      status: "hash_mismatch",
      files,
      mismatchedFiles,
      gitignoreUpdated,
    };
  }

  if (options.keepLegacy !== true) {
    rmSync(legacyDir, { recursive: true, force: true });
  }

  return {
    ...base,
    status: "migrated",
    files,
    gitignoreUpdated,
    legacyRemoved: options.keepLegacy !== true,
  };
}
