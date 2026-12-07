import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { migrateLegacySlopguardDir } from "@/lib/core/migration";

const LEGACY = ".slopguard";
const TARGET = ".wonderguard";
const roots: string[] = [];

function tempProject(): string {
  const root = mkdtempSync(join(tmpdir(), "wg-migrate-"));
  roots.push(root);
  return root;
}

function writeLegacyFile(project: string, relativePath: string, content: string): void {
  const target = join(project, LEGACY, ...relativePath.split("/"));
  mkdirSync(join(target, ".."), { recursive: true });
  writeFileSync(target, content, "utf8");
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop();

    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

describe("migrateLegacySlopguardDir dry run", () => {
  it("lists every file with its size and digest without writing anything", () => {
    const project = tempProject();
    const audit = '{"schemaVersion":"1.0.0"}\n';
    const history = '{"scans":[]}\n';

    writeLegacyFile(project, "audit.json", audit);
    writeLegacyFile(project, "history/2026-12-01.json", history);

    const result = migrateLegacySlopguardDir(project, { dryRun: true });

    expect(result.status).toBe("dry_run");
    expect(result.files.map((file) => file.relativePath).sort()).toEqual([
      "audit.json",
      "history/2026-12-01.json",
    ]);
    expect(result.files.find((file) => file.relativePath === "audit.json")).toEqual({
      relativePath: "audit.json",
      bytes: Buffer.byteLength(audit, "utf8"),
      sha256: sha256(audit),
    });
    expect(result.gitignoreUpdated).toBe(false);
    expect(result.legacyRemoved).toBe(false);
    expect(existsSync(join(project, TARGET))).toBe(false);
    expect(existsSync(join(project, ".gitignore"))).toBe(false);
    expect(existsSync(join(project, LEGACY, "audit.json"))).toBe(true);
  });
});

describe("migrateLegacySlopguardDir copy and verify", () => {
  it("copies every file, verifies it byte for byte, and removes the legacy folder", () => {
    const project = tempProject();
    const audit = '{"schemaVersion":"1.0.0","scans":[1,2,3]}\n';
    const nested = "nested value\n";

    writeLegacyFile(project, "audit.json", audit);
    writeLegacyFile(project, "state/last-scan.json", nested);

    const result = migrateLegacySlopguardDir(project);

    expect(result.status).toBe("migrated");
    expect(result.mismatchedFiles).toEqual([]);
    expect(result.legacyRemoved).toBe(true);
    expect(result.gitignoreUpdated).toBe(true);
    expect(readFileSync(join(project, TARGET, "audit.json"), "utf8")).toBe(audit);
    expect(readFileSync(join(project, TARGET, "state", "last-scan.json"), "utf8")).toBe(nested);
    expect(readFileSync(join(project, ".gitignore"), "utf8")).toBe(`${TARGET}/\n`);
    expect(existsSync(join(project, LEGACY))).toBe(false);
  });

  it("keeps the legacy folder when asked to", () => {
    const project = tempProject();

    writeLegacyFile(project, "audit.json", "{}\n");

    const result = migrateLegacySlopguardDir(project, { keepLegacy: true });

    expect(result.status).toBe("migrated");
    expect(result.legacyRemoved).toBe(false);
    expect(existsSync(join(project, LEGACY, "audit.json"))).toBe(true);
    expect(existsSync(join(project, TARGET, "audit.json"))).toBe(true);
  });

  it("aborts without touching the legacy folder when a copied file does not match", () => {
    const project = tempProject();

    writeLegacyFile(project, "audit.json", '{"real":true}\n');

    const result = migrateLegacySlopguardDir(project, {
      copyFile: (_source, destination) => {
        writeFileSync(destination, '{"corrupted":true}\n', "utf8");
      },
    });

    expect(result.status).toBe("hash_mismatch");
    expect(result.mismatchedFiles).toEqual(["audit.json"]);
    expect(result.legacyRemoved).toBe(false);
    expect(result.files.map((file) => file.relativePath)).toEqual(["audit.json"]);
    expect(readFileSync(join(project, LEGACY, "audit.json"), "utf8")).toBe('{"real":true}\n');
  });
});

describe("migrateLegacySlopguardDir .gitignore handling", () => {
  it("appends the entry to an existing file that has no trailing newline", () => {
    const project = tempProject();

    writeLegacyFile(project, "audit.json", "{}\n");
    writeFileSync(join(project, ".gitignore"), "node_modules", "utf8");

    const result = migrateLegacySlopguardDir(project);

    expect(result.gitignoreUpdated).toBe(true);
    expect(readFileSync(join(project, ".gitignore"), "utf8")).toBe(`node_modules\n${TARGET}/\n`);
  });

  it("never duplicates an entry that is already present", () => {
    const project = tempProject();

    writeLegacyFile(project, "audit.json", "{}\n");
    writeFileSync(join(project, ".gitignore"), `${TARGET}/\n`, "utf8");

    const result = migrateLegacySlopguardDir(project);

    expect(result.gitignoreUpdated).toBe(false);
    expect(readFileSync(join(project, ".gitignore"), "utf8")).toBe(`${TARGET}/\n`);
  });
});

describe("migrateLegacySlopguardDir idempotence", () => {
  it("reports already_migrated once the legacy folder is gone", () => {
    const project = tempProject();

    writeLegacyFile(project, "audit.json", "{}\n");
    expect(migrateLegacySlopguardDir(project).status).toBe("migrated");

    const second = migrateLegacySlopguardDir(project);

    expect(second.status).toBe("already_migrated");
    expect(second.legacyRemoved).toBe(false);
    expect(readFileSync(join(project, TARGET, "audit.json"), "utf8")).toBe("{}\n");
  });

  it("reports nothing_to_migrate when neither folder exists", () => {
    const project = tempProject();

    expect(migrateLegacySlopguardDir(project).status).toBe("nothing_to_migrate");
  });

  it("uses platform-independent relative paths", () => {
    const project = tempProject();

    writeLegacyFile(project, "a/b/c.json", "{}\n");

    const [record] = migrateLegacySlopguardDir(project, { dryRun: true }).files;

    expect(record?.relativePath).toBe("a/b/c.json");
    expect(record?.relativePath).not.toContain(sep);
  });
});
