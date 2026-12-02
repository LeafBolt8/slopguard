/**
 * Package-name validation.
 *
 * Every hostile string is rejected here, locally, before a registry URL exists.
 * Nothing downstream — the URL builder, the live adapter, the scanner — accepts
 * an unvalidated name, so a crafted name can never shape a request or a path.
 */

import { MAX_PACKAGE_NAME_LENGTH, NPM_REGISTRY_ORIGIN } from "@/lib/constants/security";

export interface ValidPackageName {
  valid: true;
  packageName: string;
  scope: string | null;
}

export interface InvalidPackageName {
  valid: false;
  packageName: string;
  reason: string;
}

export type PackageNameValidation = ValidPackageName | InvalidPackageName;

/** Printable ASCII only, and never a slash inside a segment. */
const ALLOWED_SEGMENT_PATTERN = /^[a-z0-9._-]+$/;

const PRINTABLE_ASCII_MIN = 0x21;
const PRINTABLE_ASCII_MAX = 0x7e;

const MAX_REPORTED_NAME_LENGTH = 64;

const ALLOWED_SEGMENT_CHARACTERS = "lowercase letters, digits, dot, dash and underscore";

function reject(packageName: string, reason: string): InvalidPackageName {
  return { valid: false, packageName, reason };
}

function shorten(packageName: string): string {
  return packageName.length > MAX_REPORTED_NAME_LENGTH
    ? `${packageName.slice(0, MAX_REPORTED_NAME_LENGTH)}...`
    : packageName;
}

function hasUnprintableCharacter(value: string): boolean {
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint < PRINTABLE_ASCII_MIN || codePoint > PRINTABLE_ASCII_MAX) {
      return true;
    }
  }

  return false;
}

/**
 * Validate an npm package name without touching the network.
 *
 * Rules: 1..214 characters, printable ASCII, lowercase, no percent escapes, no
 * backslashes, no `..`, at most one slash, and a scoped name must be `@scope/name`
 * with neither segment starting with a dot or an underscore.
 */
export function validatePackageName(candidate: unknown): PackageNameValidation {
  if (typeof candidate !== "string") {
    return reject("", "a package name must be a string");
  }

  if (candidate.length === 0) {
    return reject("", "a package name must not be empty");
  }

  const display = shorten(candidate);

  if (candidate.length > MAX_PACKAGE_NAME_LENGTH) {
    return reject(display, `a package name must be at most ${MAX_PACKAGE_NAME_LENGTH} characters`);
  }

  if (hasUnprintableCharacter(candidate)) {
    return reject(display, "a package name must be printable ASCII");
  }

  if (candidate !== candidate.toLowerCase()) {
    return reject(display, "a package name must be lowercase");
  }

  if (candidate.includes("%")) {
    return reject(display, "a package name must not contain percent escapes");
  }

  if (candidate.includes("\\")) {
    return reject(display, "a package name must not contain backslashes");
  }

  if (candidate.includes("..")) {
    return reject(display, "a package name must not contain a dot-dot sequence");
  }

  const segments = candidate.split("/");

  if (segments.length > 2) {
    return reject(display, "a package name must contain at most one slash");
  }

  if (segments.length === 2) {
    const rawScope = segments[0] ?? "";
    const name = segments[1] ?? "";

    if (!rawScope.startsWith("@")) {
      return reject(display, "a scoped package name must start with @");
    }

    const scope = rawScope.slice(1);

    if (scope.length === 0) {
      return reject(display, "a scoped package name must name a scope");
    }

    if (name.length === 0) {
      return reject(display, "a scoped package name must name a package after the slash");
    }

    if (!ALLOWED_SEGMENT_PATTERN.test(scope) || !ALLOWED_SEGMENT_PATTERN.test(name)) {
      return reject(display, `a package name must use only ${ALLOWED_SEGMENT_CHARACTERS}`);
    }

    if (scope.startsWith(".") || scope.startsWith("_")) {
      return reject(display, "a scope must not start with a dot or an underscore");
    }

    if (name.startsWith(".") || name.startsWith("_")) {
      return reject(display, "a package name must not start with a dot or an underscore");
    }

    return { valid: true, packageName: `${rawScope}/${name}`, scope };
  }

  const name = segments[0] ?? "";

  if (name.startsWith(".") || name.startsWith("_")) {
    return reject(display, "a package name must not start with a dot or an underscore");
  }

  if (!ALLOWED_SEGMENT_PATTERN.test(name)) {
    return reject(display, `a package name must use only ${ALLOWED_SEGMENT_CHARACTERS}`);
  }

  return { valid: true, packageName: name, scope: null };
}

export class InvalidPackageNameError extends Error {
  readonly packageName: string;
  readonly reason: string;

  constructor(packageName: string, reason: string) {
    super(`refusing to build a registry URL for ${JSON.stringify(packageName)}: ${reason}`);
    this.name = "InvalidPackageNameError";
    this.packageName = packageName;
    this.reason = reason;
  }
}

/**
 * Build `${NPM_REGISTRY_ORIGIN}/${encodeURIComponent(name)}`.
 *
 * `encodeURIComponent` is what turns `@scope/pkg` into the single path segment
 * `%40scope%2Fpkg` the registry expects. The name is validated first, so this
 * function throws rather than emitting a URL for a hostile string.
 */
export function buildRegistryPackageUrl(packageName: string): string {
  const validation = validatePackageName(packageName);

  if (!validation.valid) {
    throw new InvalidPackageNameError(validation.packageName, validation.reason);
  }

  return `${NPM_REGISTRY_ORIGIN}/${encodeURIComponent(validation.packageName)}`;
}
