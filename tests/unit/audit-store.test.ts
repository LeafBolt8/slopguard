import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { MAX_AUDIT_RECORDS } from "@/lib/constants/security";
import {
  appendSupplyChainScans,
  createEmptyAuditStore,
  readAuditStore,
  resolveAuditPaths,
  writeAuditStore,
} from "@/lib/store/audit-store";
import type { SupplyChainScanRecord } from "@/types/slopguard";

const createdRoots: string[] = [];

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), "slopguard-audit-"));
  createdRoots.push(root);
  return root;
}

function makeScan(id: string, scannedAt: string): SupplyChainScanRecord {
  return {
    id,
    scannedAt,
    source: "check",
    offline: true,
    packageName: `pkg-${id}`,
    version: "1.0.0",
    score: 0,
    severity: "LOW",
    blocked: false,
    signals: [],
    typosquatTarget: null,
    levenshteinDistance: null,
  };
}

afterEach(() => {
  for (const root of createdRoots) {
    rmSync(root, { recursive: true, force: true });
  }
  createdRoots.length = 0;
});

describe("audit store", () => {
  it("returns a valid store when audit.json is missing", () => {
    const root = makeRoot();

    const store = readAuditStore(root);

    expect(store.schemaVersion).toBe("1.0.0");
    expect(store.supplyChainScans).toEqual([]);
    expect(store.secretScans).toEqual([]);
    expect(store.benchmarkRuns).toEqual([]);
    expect(existsSync(resolveAuditPaths(root).auditFile)).toBe(false);
  });

  it("discards a stray audit.json.tmp on read", () => {
    const root = makeRoot();
    const paths = resolveAuditPaths(root);

    mkdirSync(paths.auditDir, { recursive: true });
    writeFileSync(paths.tempFile, "{ partial write", "utf8");

    const store = readAuditStore(root);

    expect(existsSync(paths.tempFile)).toBe(false);
    expect(store.schemaVersion).toBe("1.0.0");
  });

  it("falls back to a fresh store when the JSON is corrupt", () => {
    const root = makeRoot();
    const paths = resolveAuditPaths(root);

    mkdirSync(paths.auditDir, { recursive: true });
    writeFileSync(paths.auditFile, "not json at all {{{", "utf8");

    expect(() => readAuditStore(root)).not.toThrow();

    const store = readAuditStore(root);
    expect(store.schemaVersion).toBe("1.0.0");
    expect(store.supplyChainScans).toHaveLength(0);
  });

  it("falls back to a fresh store when schemaVersion does not match", () => {
    const root = makeRoot();
    const paths = resolveAuditPaths(root);

    mkdirSync(paths.auditDir, { recursive: true });
    writeFileSync(
      paths.auditFile,
      JSON.stringify({ schemaVersion: "0.9.0", supplyChainScans: [{ id: "stale" }] }),
      "utf8",
    );

    const store = readAuditStore(root);

    expect(store.schemaVersion).toBe("1.0.0");
    expect(store.supplyChainScans).toHaveLength(0);
  });

  it("writes atomically and leaves no temp file behind", () => {
    const root = makeRoot();
    const paths = resolveAuditPaths(root);
    const store = createEmptyAuditStore(new Date("2026-01-01T00:00:00.000Z"));

    writeAuditStore(store, root);

    expect(existsSync(paths.auditFile)).toBe(true);
    expect(existsSync(paths.tempFile)).toBe(false);

    const onDisk = JSON.parse(readFileSync(paths.auditFile, "utf8")) as { schemaVersion: string };
    expect(onDisk.schemaVersion).toBe("1.0.0");
  });

  it("caps supply-chain records at MAX_AUDIT_RECORDS newest-first", () => {
    const root = makeRoot();
    const total = MAX_AUDIT_RECORDS + 5;
    const records = Array.from({ length: total }, (_unused, index) =>
      makeScan(`id-${index}`, new Date(2026, 0, 1, 0, 0, index).toISOString()),
    );

    const store = appendSupplyChainScans(records, root);

    expect(store.supplyChainScans).toHaveLength(MAX_AUDIT_RECORDS);
    expect(store.supplyChainScans[0]?.id).toBe("id-0");
    expect(store.supplyChainScans[MAX_AUDIT_RECORDS - 1]?.id).toBe(`id-${MAX_AUDIT_RECORDS - 1}`);

    const reloaded = readAuditStore(root);
    expect(reloaded.supplyChainScans).toHaveLength(MAX_AUDIT_RECORDS);
    expect(existsSync(resolveAuditPaths(root).tempFile)).toBe(false);
  });

  it("prepends new scans ahead of stored ones", () => {
    const root = makeRoot();

    appendSupplyChainScans([makeScan("older", "2026-01-01T00:00:00.000Z")], root);
    const store = appendSupplyChainScans([makeScan("newer", "2026-01-02T00:00:00.000Z")], root);

    expect(store.supplyChainScans.map((scan) => scan.id)).toEqual(["newer", "older"]);
  });
});
