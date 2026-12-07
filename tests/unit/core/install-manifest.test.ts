import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { InstallManifestEntry } from "@/lib/core/contracts";
import {
  buildManifestEntryId,
  buildUninstallPlan,
  getInstallManifestPath,
  readInstallManifest,
  recordManifestEntry,
  removeManifestEntry,
} from "@/lib/core/install-manifest";

const roots: string[] = [];

function tempHome(): { home: string; env: { WONDERGUARD_HOME: string } } {
  const home = mkdtempSync(join(tmpdir(), "wg-manifest-"));
  roots.push(home);
  return { home, env: { WONDERGUARD_HOME: home } };
}

function fileEntry(path: string, checksum = "abc123"): InstallManifestEntry {
  return {
    kind: "file",
    path,
    createdByPass: "8b",
    reversible: true,
    checksum,
    previousValue: null,
  };
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop();

    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

describe("getInstallManifestPath", () => {
  it("lives inside the Wonder Guard home directory", () => {
    const { home, env } = tempHome();

    expect(getInstallManifestPath(env)).toBe(join(home, "install-manifest.json"));
  });
});

describe("readInstallManifest", () => {
  it("returns null when no manifest has been written yet", () => {
    const { env } = tempHome();

    expect(readInstallManifest(env)).toBeNull();
  });

  it("returns null instead of throwing on a damaged manifest", () => {
    const { home, env } = tempHome();

    writeFileSync(join(home, "install-manifest.json"), "{not json", "utf8");

    expect(readInstallManifest(env)).toBeNull();
  });
});

describe("recordManifestEntry", () => {
  it("creates the manifest atomically with the locked contract shape", () => {
    const { home, env } = tempHome();
    const entry = fileEntry("C:\\Users\\Test\\AppData\\Local\\WonderGuard\\profile-block.txt");

    const manifest = recordManifestEntry(entry, { env });

    expect(manifest.schemaVersion).toBe("1.0.0");
    expect(manifest.product).toBe("WonderGuard");
    expect(manifest.entries).toEqual([entry]);
    expect(Number.isNaN(Date.parse(manifest.installedAt))).toBe(false);

    const onDisk = JSON.parse(
      readFileSync(join(home, "install-manifest.json"), "utf8"),
    ) as typeof manifest;

    expect(onDisk.entries).toEqual([entry]);
    expect(readInstallManifest(env)).toEqual(manifest);
  });

  it("replaces an entry with the same kind and path instead of duplicating it", () => {
    const { home, env } = tempHome();
    const path = join(home, "hook.sh");
    const profilePath = join(home, "profile.ps1");

    recordManifestEntry(fileEntry(path, "first"), { env });
    recordManifestEntry(fileEntry(profilePath, "profile"), { env });
    const manifest = recordManifestEntry(fileEntry(path, "second"), { env });

    expect(manifest.entries).toHaveLength(2);
    expect(manifest.entries.filter((entry) => entry.path === path)).toHaveLength(1);
    expect(manifest.entries.find((entry) => entry.path === path)?.checksum).toBe("second");
  });

  it("keeps the original installedAt when more entries are recorded", () => {
    const { env } = tempHome();

    const first = recordManifestEntry(fileEntry("a"), {
      env,
      now: new Date("2026-12-01T00:00:00.000Z"),
    });
    const second = recordManifestEntry(fileEntry("b"), {
      env,
      now: new Date("2026-12-07T00:00:00.000Z"),
    });

    expect(second.installedAt).toBe(first.installedAt);
    expect(second.installedAt).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("removeManifestEntry", () => {
  it("removes exactly the entry with the given id", () => {
    const { env } = tempHome();
    const keep = fileEntry("keep");
    const remove = fileEntry("remove");

    recordManifestEntry(keep, { env });
    recordManifestEntry(remove, { env });

    const manifest = removeManifestEntry(buildManifestEntryId(remove), { env });

    expect(manifest.entries).toEqual([keep]);
  });

  it("is a no-op for an unknown id and writes nothing destructive", () => {
    const { env } = tempHome();

    recordManifestEntry(fileEntry("keep"), { env });

    const manifest = removeManifestEntry("file:missing", { env });

    expect(manifest.entries).toHaveLength(1);
  });
});

describe("buildUninstallPlan", () => {
  it("returns a deterministic, plain-English, structured plan", () => {
    const manifest = {
      schemaVersion: "1.0.0" as const,
      product: "WonderGuard" as const,
      installedAt: "2026-12-01T00:00:00.000Z",
      entries: [
        {
          kind: "registry" as const,
          path: "HKCU\\Software\\WonderGuard",
          createdByPass: "8c",
          reversible: false,
          checksum: null,
          previousValue: "old-value",
        },
        fileEntry("C:\\Users\\Test\\AppData\\Local\\WonderGuard\\hook.sh"),
      ],
    };

    const plan = buildUninstallPlan(manifest);

    expect(plan.total).toBe(2);
    expect(plan.reversible).toBe(1);
    expect(plan.irreversible).toBe(1);
    expect(plan.items.map((item) => item.id)).toEqual([...plan.items.map((item) => item.id)].sort());
    expect(plan.items.find((item) => item.kind === "file")?.action).toContain("Delete the file");
    expect(plan.items.find((item) => item.kind === "registry")?.action).toContain("cannot undo");
    expect(plan.lines).toHaveLength(2);
    expect(plan.lines.join("\n")).toContain("hook.sh");
    expect(buildUninstallPlan(manifest)).toEqual(plan);
  });

  it("handles a missing manifest as an empty plan", () => {
    const plan = buildUninstallPlan(null);

    expect(plan.total).toBe(0);
    expect(plan.items).toEqual([]);
    expect(plan.lines).toEqual([]);
  });
});

describe("manifest storage isolation", () => {
  it("never writes outside WONDERGUARD_HOME", () => {
    const { home, env } = tempHome();

    recordManifestEntry(fileEntry("a"), { env });

    expect(existsSync(join(home, "install-manifest.json"))).toBe(true);
    expect(existsSync(join(home, "state"))).toBe(false);

    mkdirSync(join(home, "state"), { recursive: true });
    expect(readInstallManifest(env)?.entries).toHaveLength(1);
  });
});
