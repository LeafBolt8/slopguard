import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/check/[module]/route";
import { GET } from "@/app/api/status/route";
import {
  ALL_GUARD_MODULES,
  MODULE_OPERATIONAL_STATES,
  MODULE_STATE_LABELS,
  type ModuleStatus,
} from "@/lib/core/contracts";
import type { SupplyChainScanRecord } from "@/types/slopguard";
import {
  MODULE_FRESHNESS_WINDOW_MS,
  getAllModuleStatuses,
  runModuleQuickCheck,
  UnknownModuleError,
} from "@/lib/dashboard/module-status";
import { writeAuditStore } from "@/lib/store/audit-store";

const cleanups: (() => void)[] = [];

function temporaryDirectory(prefix: string): string {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  cleanups.push(() => rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  return directory;
}

function temporaryProject(): string {
  const directory = temporaryDirectory("wonderguard-command-centre-");
  writeFileSync(
    join(directory, "package.json"),
    JSON.stringify({ dependencies: { react: "19.3.1" } }),
    "utf8",
  );
  return directory;
}

function scan(scannedAt: string, blocked: boolean): SupplyChainScanRecord {
  return {
    id: `scan-${scannedAt}-${blocked ? "blocked" : "clean"}`,
    scannedAt,
    source: "audit",
    offline: true,
    packageName: blocked ? "recat" : "react",
    version: "1.0.0",
    score: blocked ? 100 : 0,
    severity: blocked ? "CRITICAL" : "LOW",
    blocked,
    signals: [],
    typosquatTarget: null,
    levenshteinDistance: null,
  };
}

function storeWith(record: SupplyChainScanRecord): void {
  const project = temporaryProject();
  writeAuditStore(
    {
      schemaVersion: "1.0.0",
      createdAt: record.scannedAt,
      updatedAt: record.scannedAt,
      supplyChainScans: [record],
      secretScans: [],
      benchmarkRuns: [],
    },
    project,
  );
  currentProject = project;
}

let currentProject = "";

afterEach(() => {
  currentProject = "";

  while (cleanups.length > 0) {
    cleanups.pop()?.();
  }
});

describe("getAllModuleStatuses", () => {
  it("returns all five shields in canonical order with only permitted state words", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const project = temporaryProject();
    const statuses = await getAllModuleStatuses({ homeDir: home, projectDir: project });

    expect(statuses.map((status) => status.module)).toEqual([...ALL_GUARD_MODULES]);

    for (const status of statuses) {
      expect(MODULE_OPERATIONAL_STATES).toContain(status.state);
      expect(MODULE_STATE_LABELS[status.state]).not.toBe("Protected");
      expect(status.freshnessWindowMs).toBe(MODULE_FRESHNESS_WINDOW_MS);
      expect(status.plainSummary.length).toBeGreaterThan(0);
    }

    expect(statuses.find((status) => status.module === "slop")?.state).toBe("not_checked_yet");
    expect(statuses.find((status) => status.module === "clip")?.state).toBe("not_checked_yet");
    expect(statuses.find((status) => status.module === "mail")?.state).toBe("not_checked_yet");
  });

  it("reads a recorded runtime state instead of guessing", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const project = temporaryProject();

    writeFileSync(
      join(home, "runtime-state.json"),
      JSON.stringify({
        schemaVersion: "1.0.0",
        pid: 1,
        port: 3017,
        sessionTokenHash: null,
        startedAt: "2026-12-07T10:00:00.000Z",
        heartbeatAt: "2026-12-07T10:00:05.000Z",
        moduleStates: {
          slop: "ready_to_check",
          clip: "watching_live",
          host: "needs_setup",
          mail: "not_checked_yet",
          drop: "action_needed",
        },
      }),
      "utf8",
    );

    const statuses = await getAllModuleStatuses({ homeDir: home, projectDir: project });
    const byModule = new Map(statuses.map((status) => [status.module, status]));

    expect(byModule.get("clip")?.state).toBe("watching_live");
    expect(byModule.get("host")?.state).toBe("needs_setup");
    expect(byModule.get("drop")?.state).toBe("action_needed");
    expect(byModule.get("clip")?.heartbeatAt).toBe("2026-12-07T10:00:05.000Z");
  });

  it("treats a blocking finding as action_needed and stale evidence as not checked", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const now = new Date("2026-12-07T12:00:00.000Z");

    storeWith(scan("2026-12-07T11:00:00.000Z", true));
    const blocked = await getAllModuleStatuses({ homeDir: home, projectDir: currentProject, now });

    expect(blocked.find((status) => status.module === "slop")?.state).toBe("action_needed");

    storeWith(scan("2026-11-01T11:00:00.000Z", false));
    const stale = await getAllModuleStatuses({ homeDir: home, projectDir: currentProject, now });

    expect(stale.find((status) => status.module === "slop")?.state).toBe("not_checked_yet");
    expect(stale.find((status) => status.module === "slop")?.lastCheckedAt).toBe(
      "2026-11-01T11:00:00.000Z",
    );

    storeWith(scan("2026-12-07T11:30:00.000Z", false));
    const fresh = await getAllModuleStatuses({ homeDir: home, projectDir: currentProject, now });

    expect(fresh.find((status) => status.module === "slop")?.state).toBe("ready_to_check");
  });

  it("refuses to run an unknown shield", async () => {
    await expect(runModuleQuickCheck("nope")).rejects.toBeInstanceOf(UnknownModuleError);
  });

  it("runs a real offline slop check and records its evidence", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const project = temporaryProject();
    const status = await runModuleQuickCheck("slop", { homeDir: home, projectDir: project });

    expect(status.module).toBe("slop");
    expect(status.lastCheckedAt).not.toBeNull();
    expect(["ready_to_check", "action_needed"]).toContain(status.state);
    expect(statSync(join(project, ".slopguard", "audit.json")).isFile()).toBe(true);
  });
});

describe("command centre API routes", () => {
  function request(path: string): Request {
    return new Request(`http://127.0.0.1:3017${path}`, {
      headers: { host: "127.0.0.1:3017" },
    });
  }

  it("GET /api/status answers with five statuses and no-store", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const previousHome = process.env["WONDERGUARD_HOME"];
    process.env["WONDERGUARD_HOME"] = home;

    try {
      const response = await GET(request("/api/status"));
      const body = (await response.json()) as {
        ok: boolean;
        modules: ModuleStatus[];
        generatedAt: string;
      };

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(true);
      expect(body.modules).toHaveLength(5);
      expect(body.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    } finally {
      if (previousHome === undefined) {
        delete process.env["WONDERGUARD_HOME"];
      } else {
        process.env["WONDERGUARD_HOME"] = previousHome;
      }
    }
  });

  it("POST /api/check/:module answers with a status and no-store", async () => {
    const home = temporaryDirectory("wonderguard-home-");
    const previousHome = process.env["WONDERGUARD_HOME"];
    process.env["WONDERGUARD_HOME"] = home;

    try {
      const response = await POST(request("/api/check/clip"), {
        params: Promise.resolve({ module: "clip" }),
      });
      const body = (await response.json()) as { ok: boolean; status: ModuleStatus };

      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(body.ok).toBe(true);
      expect(body.status.module).toBe("clip");
      expect(body.status.state).toBe("not_checked_yet");
    } finally {
      if (previousHome === undefined) {
        delete process.env["WONDERGUARD_HOME"];
      } else {
        process.env["WONDERGUARD_HOME"] = previousHome;
      }
    }
  });

  it("POST /api/check/:module refuses an unknown shield with a plain error", async () => {
    const response = await POST(request("/api/check/not-a-shield"), {
      params: Promise.resolve({ module: "not-a-shield" }),
    });
    const body = (await response.json()) as { ok: boolean; error: string };

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body.ok).toBe(false);
    expect(body.error).toContain("not one of the five shields");
  });
});

const SOURCE_ROOTS = ["src/components", "src/app"] as const;
const HEX_PATTERN = /#[0-9a-fA-F]{3,8}/;

function sourceFiles(directory: string): string[] {
  const entries = readdirSync(directory, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...sourceFiles(path));
    } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts") || entry.name.endsWith(".css")) {
      files.push(path);
    }
  }

  return files;
}

describe("command centre static hygiene", () => {
  it("contains no inline hex colour, no raw HTML injection and no Protected badge", () => {
    const violations: string[] = [];

    for (const root of SOURCE_ROOTS) {
      for (const file of sourceFiles(root)) {
        const content = readFileSync(file, "utf8");
        const name = relative(process.cwd(), file);

        if (HEX_PATTERN.test(content)) {
          violations.push(`${name}: inline hex colour`);
        }

        if (content.includes("dangerouslySetInnerHTML")) {
          violations.push(`${name}: dangerouslySetInnerHTML`);
        }

        if (/>Protected</.test(content) || /"Protected"/.test(content) || /'Protected'/.test(content)) {
          violations.push(`${name}: Protected badge`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
