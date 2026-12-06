import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  MAX_EVENT_LOG_ARCHIVES,
  MAX_EVENT_LOG_BYTES,
  appendModuleEvent,
  atomicWriteJson,
  getWonderGuardHomeDir,
  readModuleEvents,
  readModuleSnapshot,
  readOverviewSnapshot,
  writeModuleSnapshot,
  writeOverviewSnapshot,
} from "@/lib/core/store";

let home: string;
let savedHome: string | undefined;
let savedLocalAppData: string | undefined;

beforeEach(() => {
  savedHome = process.env["WONDERGUARD_HOME"];
  savedLocalAppData = process.env["LOCALAPPDATA"];
  home = fs.mkdtempSync(path.join(os.tmpdir(), "wg-store-"));
  process.env["WONDERGUARD_HOME"] = home;
});

afterEach(() => {
  if (savedHome === undefined) {
    delete process.env["WONDERGUARD_HOME"];
  } else {
    process.env["WONDERGUARD_HOME"] = savedHome;
  }

  if (savedLocalAppData === undefined) {
    delete process.env["LOCALAPPDATA"];
  } else {
    process.env["LOCALAPPDATA"] = savedLocalAppData;
  }

  fs.rmSync(home, { recursive: true, force: true });
});

describe("getWonderGuardHomeDir", () => {
  it("prefers WONDERGUARD_HOME so tests never touch the real store", () => {
    expect(getWonderGuardHomeDir()).toBe(home);
  });

  it("ignores an empty WONDERGUARD_HOME", () => {
    process.env["WONDERGUARD_HOME"] = "";
    process.env["LOCALAPPDATA"] = path.join(home, "LocalAppData");

    expect(getWonderGuardHomeDir()).toBe(path.win32.join(home, "LocalAppData", "WonderGuard"));
  });

  it("falls back to LOCALAPPDATA when the override is absent", () => {
    delete process.env["WONDERGUARD_HOME"];
    process.env["LOCALAPPDATA"] = path.join(home, "LocalAppData");

    expect(getWonderGuardHomeDir()).toBe(path.win32.join(home, "LocalAppData", "WonderGuard"));
  });
});

describe("appendModuleEvent", () => {
  it("appends one JSON line per event under events/<module>.jsonl", () => {
    const first = appendModuleEvent("clip", { type: "scan", summary: "Looked at pasted text" });
    appendModuleEvent("clip", { type: "scan", summary: "Looked again" });

    const file = path.join(home, "events", "clip.jsonl");
    const lines = fs.readFileSync(file, "utf8").trimEnd().split(/\r?\n/);

    expect(lines).toHaveLength(2);

    const parsed = JSON.parse(lines[0] ?? "") as Record<string, unknown>;

    expect(parsed["module"]).toBe("clip");
    expect(parsed["type"]).toBe("scan");
    expect(parsed["summary"]).toBe("Looked at pasted text");
    expect(parsed["at"]).toBe(first.at);
    expect(typeof first.at).toBe("string");
  });

  it("keeps modules in separate files", () => {
    appendModuleEvent("clip", { type: "scan", summary: "clip event" });
    appendModuleEvent("host", { type: "scan", summary: "host event" });

    expect(fs.existsSync(path.join(home, "events", "clip.jsonl"))).toBe(true);
    expect(fs.existsSync(path.join(home, "events", "host.jsonl"))).toBe(true);
    expect(readModuleEvents("host")).toHaveLength(1);
  });

  it("drops a partial trailing line instead of repairing it in place", () => {
    appendModuleEvent("drop", { type: "scan", summary: "complete" });
    fs.appendFileSync(path.join(home, "events", "drop.jsonl"), '{"module":"drop","ty');

    const events = readModuleEvents("drop");

    expect(events).toHaveLength(1);
    expect(events[0]?.summary).toBe("complete");
    expect(fs.readFileSync(path.join(home, "events", "drop.jsonl"), "utf8")).toContain("{\"module\":\"drop\",\"ty");
  });

  it("returns an empty list for a module that never logged", () => {
    expect(readModuleEvents("mail")).toEqual([]);
  });
});

describe("appendModuleEvent log rotation", () => {
  function seedOversizedLog(moduleId: "clip"): string {
    const eventsDir = path.join(home, "events");
    fs.mkdirSync(eventsDir, { recursive: true });

    const file = path.join(eventsDir, `${moduleId}.jsonl`);
    fs.writeFileSync(file, "x".repeat(MAX_EVENT_LOG_BYTES + 1), "utf8");

    return file;
  }

  it("rotates a log that has reached the byte ceiling", () => {
    const file = seedOversizedLog("clip");

    appendModuleEvent("clip", { type: "scan", summary: "after rotation" });

    expect(fs.existsSync(`${file}.1`)).toBe(true);

    const live = fs.readFileSync(file, "utf8").trimEnd().split(/\r?\n/);

    expect(live).toHaveLength(1);
    expect(live[0]).toContain("after rotation");
  });

  it("shifts archives and keeps at most three of them", () => {
    const file = seedOversizedLog("clip");

    for (let round = 0; round < 5; round += 1) {
      appendModuleEvent("clip", { type: "scan", summary: `round ${round}` });
      fs.truncateSync(file, 0);
      fs.writeFileSync(file, "x".repeat(MAX_EVENT_LOG_BYTES + 1), "utf8");
    }

    const archives = fs
      .readdirSync(path.join(home, "events"))
      .filter((name) => name.startsWith("clip.jsonl."));

    expect(MAX_EVENT_LOG_ARCHIVES).toBe(3);
    expect(archives.sort()).toEqual(["clip.jsonl.1", "clip.jsonl.2", "clip.jsonl.3"]);
  });
});

describe("atomic snapshots", () => {
  it("writes and reads a module snapshot", () => {
    writeModuleSnapshot("slop", { scans: 2, lastScore: 12 });

    expect(readModuleSnapshot("slop")).toEqual({ scans: 2, lastScore: 12 });
  });

  it("writes and reads the overview snapshot", () => {
    writeOverviewSnapshot({ generatedAt: "2026-12-06T00:00:00.000Z", modules: [] });

    expect(readOverviewSnapshot()).toEqual({
      generatedAt: "2026-12-06T00:00:00.000Z",
      modules: [],
    });
  });

  it("returns null for a missing snapshot", () => {
    expect(readModuleSnapshot("host")).toBeNull();
    expect(readOverviewSnapshot()).toBeNull();
  });

  it("returns null for a corrupt snapshot instead of throwing", () => {
    writeModuleSnapshot("host", { ok: true });
    fs.writeFileSync(path.join(home, "state", "host.json"), "{not json", "utf8");

    expect(readModuleSnapshot("host")).toBeNull();
  });

  it("leaves no temp file behind after a successful write", () => {
    writeModuleSnapshot("drop", { ok: true });

    const leftovers = fs
      .readdirSync(path.join(home, "state"))
      .filter((name) => name.includes(".tmp."));

    expect(leftovers).toEqual([]);
  });

  it("replaces an existing snapshot in one rename", () => {
    writeModuleSnapshot("mail", { version: 1 });
    writeModuleSnapshot("mail", { version: 2 });

    expect(readModuleSnapshot("mail")).toEqual({ version: 2 });
  });
});

describe("atomicWriteJson retry backoff", () => {
  it("retries EPERM and EBUSY with 10, 25, 60 and 150 ms", () => {
    const target = path.join(home, "state", "retry.json");
    const sleeps: number[] = [];
    let attempts = 0;

    atomicWriteJson(target, { ok: true }, {
      renameFile: (from, to) => {
        attempts += 1;
        if (attempts <= 2) {
          throw Object.assign(new Error("locked by another process"), { code: "EPERM" });
        }
        fs.renameSync(from, to);
      },
      sleep: (ms) => {
        sleeps.push(ms);
      },
    });

    expect(sleeps).toEqual([10, 25]);
    expect(JSON.parse(fs.readFileSync(target, "utf8"))).toEqual({ ok: true });
  });

  it("retries EBUSY too", () => {
    const target = path.join(home, "state", "busy.json");
    const sleeps: number[] = [];
    let attempts = 0;

    atomicWriteJson(target, { ok: true }, {
      renameFile: (from, to) => {
        attempts += 1;
        if (attempts === 1) {
          throw Object.assign(new Error("busy"), { code: "EBUSY" });
        }
        fs.renameSync(from, to);
      },
      sleep: (ms) => {
        sleeps.push(ms);
      },
    });

    expect(sleeps).toEqual([10]);
  });

  it("throws after the last backoff and removes the temp file", () => {
    const target = path.join(home, "state", "permanent.json");
    const sleeps: number[] = [];

    expect(() => {
      atomicWriteJson(target, { ok: true }, {
        renameFile: () => {
          throw Object.assign(new Error("still locked"), { code: "EPERM" });
        },
        sleep: (ms) => {
          sleeps.push(ms);
        },
      });
    }).toThrow(/still locked/);

    expect(sleeps).toEqual([10, 25, 60, 150]);
    expect(fs.existsSync(target)).toBe(false);

    const leftovers = fs
      .readdirSync(path.join(home, "state"))
      .filter((name) => name.includes(".tmp."));

    expect(leftovers).toEqual([]);
  });

  it("does not retry an error that is not a Windows lock error", () => {
    const target = path.join(home, "state", "fatal.json");
    const sleeps: number[] = [];

    expect(() => {
      atomicWriteJson(target, { ok: true }, {
        renameFile: () => {
          throw Object.assign(new Error("no such directory"), { code: "ENOENT" });
        },
        sleep: (ms) => {
          sleeps.push(ms);
        },
      });
    }).toThrow(/no such directory/);

    expect(sleeps).toEqual([]);
  });
});
