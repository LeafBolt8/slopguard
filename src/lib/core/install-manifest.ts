/**
 * Reversible install manifest.
 *
 * Every file, hook, profile block, registry value or moved file Wonder Guard
 * creates is recorded here with the action that undoes it. `uninstall --dry-run`
 * reads this file and nothing else, so the plan it prints is exactly what a real
 * uninstall would touch.
 */

import { existsSync, readFileSync } from "node:fs";
import { win32 } from "node:path";

import type {
  InstallEntryKind,
  InstallManifest,
  InstallManifestEntry,
} from "@/lib/core/contracts";
import { atomicWriteJson, getWonderGuardHomeDir } from "@/lib/core/store";

export const INSTALL_MANIFEST_FILENAME = "install-manifest.json";
export const INSTALL_MANIFEST_SCHEMA_VERSION = "1.0.0" as const;
export const INSTALL_MANIFEST_PRODUCT = "WonderGuard" as const;

export const INSTALL_ENTRY_KINDS: readonly InstallEntryKind[] = Object.freeze([
  "file",
  "directory",
  "registry",
  "profile-block",
  "hook",
  "quarantine-move",
  "task",
]);

export type ManifestEnvironment = Readonly<Record<string, string | undefined>>;

export interface ManifestOptions {
  readonly env?: ManifestEnvironment;
  readonly now?: Date;
}

export interface UninstallPlanItem {
  readonly id: string;
  readonly kind: InstallEntryKind;
  readonly path: string;
  readonly reversible: boolean;
  readonly action: string;
  readonly previousValue: string | null;
}

export interface UninstallPlan {
  readonly total: number;
  readonly reversible: number;
  readonly irreversible: number;
  readonly items: readonly UninstallPlanItem[];
  readonly lines: readonly string[];
}

const REVERSAL_ACTIONS: Readonly<Record<InstallEntryKind, string>> = Object.freeze({
  file: "Delete the file Wonder Guard created.",
  directory: "Delete the folder Wonder Guard created if nothing else is inside it.",
  registry: "Put the previous value back, or remove the entry Wonder Guard added.",
  "profile-block": "Remove Wonder Guard's marked block from the PowerShell profile.",
  hook: "Remove the commit hook Wonder Guard installed.",
  "quarantine-move": "Put the moved file back where it came from.",
  task: "Remove the scheduled task Wonder Guard created.",
});

const IRREVERSIBLE_ACTION = "Left in place: Wonder Guard cannot undo this automatically.";

export function getInstallManifestPath(env: ManifestEnvironment = process.env): string {
  return win32.join(getWonderGuardHomeDir(env), INSTALL_MANIFEST_FILENAME);
}

/** Stable identity for dedupe and removal; the contract has no id field of its own. */
export function buildManifestEntryId(entry: InstallManifestEntry): string {
  return `${entry.kind}:${entry.path}`;
}

function isEntry(value: unknown): value is InstallManifestEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    typeof candidate.kind === "string" &&
    INSTALL_ENTRY_KINDS.includes(candidate.kind as InstallEntryKind) &&
    typeof candidate.path === "string" &&
    candidate.path.length > 0 &&
    typeof candidate.createdByPass === "string" &&
    typeof candidate.reversible === "boolean" &&
    (typeof candidate.checksum === "string" || candidate.checksum === null) &&
    (typeof candidate.previousValue === "string" || candidate.previousValue === null)
  );
}

export function isInstallManifest(value: unknown): value is InstallManifest {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  return (
    candidate.schemaVersion === INSTALL_MANIFEST_SCHEMA_VERSION &&
    candidate.product === INSTALL_MANIFEST_PRODUCT &&
    typeof candidate.installedAt === "string" &&
    Array.isArray(candidate.entries) &&
    candidate.entries.every(isEntry)
  );
}

/** Return the saved manifest, or `null` when it is absent or damaged. */
export function readInstallManifest(env: ManifestEnvironment = process.env): InstallManifest | null {
  const path = getInstallManifestPath(env);

  if (!existsSync(path)) {
    return null;
  }

  try {
    const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;

    return isInstallManifest(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function emptyManifest(now: Date): InstallManifest {
  return {
    schemaVersion: INSTALL_MANIFEST_SCHEMA_VERSION,
    product: INSTALL_MANIFEST_PRODUCT,
    installedAt: now.toISOString(),
    entries: [],
  };
}

function writeManifest(manifest: InstallManifest, env: ManifestEnvironment): void {
  atomicWriteJson(getInstallManifestPath(env), manifest);
}

/** Record what an install action created, replacing any entry for the same thing. */
export function recordManifestEntry(
  entry: InstallManifestEntry,
  options: ManifestOptions = {},
): InstallManifest {
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();
  const existing = readInstallManifest(env) ?? emptyManifest(now);
  const id = buildManifestEntryId(entry);
  const index = existing.entries.findIndex((candidate) => buildManifestEntryId(candidate) === id);
  const entries =
    index === -1
      ? [...existing.entries, entry]
      : existing.entries.map((candidate, position) => (position === index ? entry : candidate));
  const manifest: InstallManifest = { ...existing, entries };

  writeManifest(manifest, env);

  return manifest;
}

/** Remove one recorded entry by its stable id; an unknown id changes nothing. */
export function removeManifestEntry(
  id: string,
  options: ManifestOptions = {},
): InstallManifest {
  const env = options.env ?? process.env;
  const now = options.now ?? new Date();
  const existing = readInstallManifest(env);

  if (existing === null) {
    return emptyManifest(now);
  }

  const entries = existing.entries.filter((entry) => buildManifestEntryId(entry) !== id);

  if (entries.length === existing.entries.length) {
    return existing;
  }

  const manifest: InstallManifest = { ...existing, entries };

  writeManifest(manifest, env);

  return manifest;
}

/**
 * Turn a manifest into the exact plan `uninstall --dry-run` prints.
 *
 * Sorted by id so two runs over the same manifest are byte-identical.
 */
export function buildUninstallPlan(manifest: InstallManifest | null): UninstallPlan {
  const items = (manifest?.entries ?? [])
    .map((entry): UninstallPlanItem => {
      const reversible = entry.reversible;

      return {
        id: buildManifestEntryId(entry),
        kind: entry.kind,
        path: entry.path,
        reversible,
        action: reversible ? REVERSAL_ACTIONS[entry.kind] : IRREVERSIBLE_ACTION,
        previousValue: entry.previousValue,
      };
    })
    .sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));

  const lines = items.map((item) => `- [${item.kind}] ${item.path} — ${item.action}`);

  return {
    total: items.length,
    reversible: items.filter((item) => item.reversible).length,
    irreversible: items.filter((item) => !item.reversible).length,
    items,
    lines,
  };
}
