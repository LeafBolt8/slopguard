/**
 * Path containment for anything a user, a manifest or a network response names.
 *
 * Windows adds three traps that a naive `path.resolve` check misses:
 *   - reserved device names (`NUL`, `CON`, `COM1`) that ignore the extension
 *   - NTFS alternate data streams, written with a colon after the file name
 *   - junctions and symlinks, which can point outside the declared root
 *
 * Every candidate is rejected before the caller opens it, and the rejection is
 * a typed error so the CLI can print one plain-English line and exit 2.
 */

import { realpathSync } from "node:fs";
import { win32 } from "node:path";

export type PathContainmentErrorCode =
  | "empty_path"
  | "null_byte"
  | "reserved_device_name"
  | "ads_stream"
  | "escapes_base";

export class PathContainmentError extends Error {
  readonly code: PathContainmentErrorCode;
  readonly candidatePath: string;
  readonly baseDir: string;

  constructor(code: PathContainmentErrorCode, message: string, baseDir: string, candidatePath: string) {
    super(message);
    this.name = "PathContainmentError";
    this.code = code;
    this.baseDir = baseDir;
    this.candidatePath = candidatePath;
  }
}

export interface ContainmentOptions {
  /** Opt in only for a caller that genuinely means to write an NTFS stream. */
  readonly allowAdsStream?: boolean;
}

const RESERVED_DEVICE_NAMES: readonly string[] = Object.freeze([
  "CON",
  "PRN",
  "AUX",
  "NUL",
  ...Array.from({ length: 9 }, (_unused, index) => `COM${index + 1}`),
  ...Array.from({ length: 9 }, (_unused, index) => `LPT${index + 1}`),
]);

const DRIVE_PREFIX = /^[a-zA-Z]:/;
const PATH_SEPARATORS = /[\\/]+/;

function isReservedDeviceName(candidatePath: string): boolean {
  for (const segment of candidatePath.split(PATH_SEPARATORS)) {
    const baseName = segment.split(".")[0]?.trim().toUpperCase() ?? "";

    if (RESERVED_DEVICE_NAMES.includes(baseName)) {
      return true;
    }
  }

  return false;
}

/** A colon after the drive letter is an NTFS stream, not a path separator. */
function hasAlternateDataStream(candidatePath: string): boolean {
  return DRIVE_PREFIX.test(candidatePath)
    ? candidatePath.slice(2).includes(":")
    : candidatePath.includes(":");
}

/** Compare without a trailing separator, so a drive root (`C:\\`) works too. */
function isInsideBase(baseDir: string, candidate: string): boolean {
  const normalizedBase = win32.resolve(baseDir).toLowerCase().replace(/[\\/]+$/, "");
  const normalizedCandidate = win32.resolve(candidate).toLowerCase();

  return (
    normalizedCandidate === normalizedBase ||
    normalizedCandidate === `${normalizedBase}\\` ||
    normalizedCandidate.startsWith(`${normalizedBase}\\`)
  );
}

/**
 * Resolve the real location of the longest existing prefix, then re-append the
 * part that does not exist yet. A junction in the middle of the path is thus
 * followed to its real target before containment is decided.
 */
function realPathOfExistingAncestor(targetPath: string): string {
  let current = targetPath;
  const missing: string[] = [];

  for (;;) {
    try {
      const real = realpathSync.native(current);

      return missing.length === 0 ? real : win32.join(real, ...missing.reverse());
    } catch {
      const parent = win32.dirname(current);

      if (parent === current) {
        return targetPath;
      }

      missing.push(win32.basename(current));
      current = parent;
    }
  }
}

/**
 * Resolve `candidatePath` under `baseDir` or throw.
 *
 * Returns the resolved absolute path, never a path that escapes the base, never
 * a device name and — unless explicitly allowed — never an NTFS stream.
 */
export function canonicalizeContainmentPath(
  baseDir: string,
  candidatePath: string,
  options: ContainmentOptions = {},
): string {
  if (candidatePath.trim().length === 0) {
    throw new PathContainmentError(
      "empty_path",
      "A path is required and none was given.",
      baseDir,
      candidatePath,
    );
  }

  if (candidatePath.includes("\u0000")) {
    throw new PathContainmentError(
      "null_byte",
      "The path contains a null byte, which Windows treats as the end of the name.",
      baseDir,
      candidatePath,
    );
  }

  if (isReservedDeviceName(candidatePath)) {
    throw new PathContainmentError(
      "reserved_device_name",
      "Windows reserves that name for a device, so it cannot be used as a file name.",
      baseDir,
      candidatePath,
    );
  }

  if (options.allowAdsStream !== true && hasAlternateDataStream(candidatePath)) {
    throw new PathContainmentError(
      "ads_stream",
      "The path names an alternate data stream, which is not allowed here.",
      baseDir,
      candidatePath,
    );
  }

  const resolved = win32.resolve(baseDir, candidatePath);

  if (!isInsideBase(baseDir, resolved)) {
    throw new PathContainmentError(
      "escapes_base",
      "That path points outside the folder it is allowed to use.",
      baseDir,
      candidatePath,
    );
  }

  const realBase = realPathOfExistingAncestor(baseDir);
  const realCandidate = realPathOfExistingAncestor(resolved);

  if (!isInsideBase(realBase, realCandidate)) {
    throw new PathContainmentError(
      "escapes_base",
      "That path resolves, through a link, to a location outside its folder.",
      baseDir,
      candidatePath,
    );
  }

  return resolved;
}
