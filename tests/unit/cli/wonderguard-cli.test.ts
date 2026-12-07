import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import type { CliIo } from "@/cli/wonderguard";
import { runWonderGuardCli } from "@/cli/wonderguard";
import type { DoctorHostFacts } from "@/lib/core/doctor";
import { recordManifestEntry } from "@/lib/core/install-manifest";

const PROJECT_ROOT = process.cwd();
const TSX_CLI = join(PROJECT_ROOT, "node_modules", "tsx", "dist", "cli.mjs");

const roots: string[] = [];

interface Captured {
  readonly io: CliIo;
  readonly out: string[];
  readonly err: string[];
}

function createIo(env: Record<string, string> = {}, cwd = PROJECT_ROOT): Captured {
  const out: string[] = [];
  const err: string[] = [];

  return {
    io: {
      stdout: (text) => out.push(text),
      stderr: (text) => err.push(text),
      env,
      cwd,
    },
    out,
    err,
  };
}

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "wg-cli-"));
  roots.push(dir);
  return dir;
}

function healthyFacts(): DoctorHostFacts {
  return {
    platform: "win32",
    nodeVersion: "v24.22.0",
    nodePath: "C:\\Program Files\\nodejs\\node.exe",
    cscPath: "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
    cscExists: true,
    homeDir: "C:\\Users\\Test\\AppData\\Local\\WonderGuard",
    homeWritable: true,
    manifestFileExists: false,
    manifestValid: true,
    defender: { realTimeProtectionEnabled: true, tamperProtected: true },
    smartAppControlState: 0,
    profile: { path: "C:\\Users\\Test\\OneDrive\\Documents\\WindowsPowerShell\\profile.ps1", exists: false, oneDrive: true },
    executionPolicies: { CurrentUser: "RemoteSigned" },
  };
}

afterEach(() => {
  vi.restoreAllMocks();

  while (roots.length > 0) {
    const root = roots.pop();

    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

describe("runWonderGuardCli usage", () => {
  it("prints help and exits clean", async () => {
    const captured = createIo();

    await expect(runWonderGuardCli(["--help"], captured.io)).resolves.toBe(0);

    const output = captured.out.join("");

    expect(output).toContain("wonderguard <command>");
    expect(output).toContain("status");
    expect(output).toContain("doctor");
    expect(output).toContain("migrate");
    expect(output).toContain("uninstall --dry-run");
    expect(output).toContain("slop <command>");
    expect(captured.err).toEqual([]);
  });

  it("prints the version and exits clean", async () => {
    const captured = createIo();

    await expect(runWonderGuardCli(["--version"], captured.io)).resolves.toBe(0);

    expect(captured.out.join("").trim()).toMatch(/^wonderguard \d+\.\d+\.\d+$/);
  });

  it("refuses a missing command with the usage exit code", async () => {
    const captured = createIo();

    await expect(runWonderGuardCli([], captured.io)).resolves.toBe(2);
    expect(captured.err.join("")).toContain("--help");
  });

  it("refuses an unknown command with the usage exit code", async () => {
    const captured = createIo();

    await expect(runWonderGuardCli(["nonsense"], captured.io)).resolves.toBe(2);
    expect(captured.err.join("")).toContain("nonsense");
  });

  it("refuses --sarif until a command can emit a findings report", async () => {
    const captured = createIo();

    await expect(runWonderGuardCli(["status", "--sarif"], captured.io)).resolves.toBe(2);
    expect(captured.err.join("")).toContain("SARIF");
  });
});

describe("wonderguard status", () => {
  it("prints the five shields with locked plain-English labels", async () => {
    const captured = createIo({ WONDERGUARD_HOME: join(tempDir(), "missing") });

    await expect(runWonderGuardCli(["status", "--json"], captured.io)).resolves.toBe(0);

    const report = JSON.parse(captured.out.join("")) as {
      modules: { id: string; title: string; state: string; label: string }[];
    };

    expect(report.modules).toHaveLength(5);
    expect(report.modules.map((module) => module.title)).toEqual([
      "Apps & Code",
      "Copy & Paste",
      "PC & Startup",
      "Email Checker",
      "Downloads & Files",
    ]);
    expect(report.modules.find((module) => module.id === "slop")?.label).toBe("Ready to Check");
    expect(report.modules.find((module) => module.id === "clip")?.label).toBe("Not Checked Yet");
  });

  it("exits with the findings code when a stored state needs action", async () => {
    const home = tempDir();

    writeFileSync(
      join(home, "runtime-state.json"),
      JSON.stringify({
        schemaVersion: "1.0.0",
        pid: null,
        port: null,
        sessionTokenHash: null,
        startedAt: null,
        heartbeatAt: null,
        moduleStates: {
          slop: "action_needed",
          clip: "not_checked_yet",
          host: "not_checked_yet",
          mail: "not_checked_yet",
          drop: "not_checked_yet",
        },
      }),
      "utf8",
    );

    const captured = createIo({ WONDERGUARD_HOME: home });

    await expect(runWonderGuardCli(["status", "--json"], captured.io)).resolves.toBe(1);
    expect(captured.out.join("")).toContain('"action_needed"');
  });

  it("prints plain text without the word Protected", async () => {
    const captured = createIo({ WONDERGUARD_HOME: join(tempDir(), "missing") });

    await expect(runWonderGuardCli(["status"], captured.io)).resolves.toBe(0);

    const output = captured.out.join("");

    expect(output).toContain("Apps & Code");
    expect(output).toContain("Ready to Check");
    expect(output).not.toContain("Protected");
  });
});

describe("wonderguard doctor", () => {
  it("returns structured checks and exits clean on a healthy host", async () => {
    const captured = createIo();

    await expect(
      runWonderGuardCli(["doctor", "--json"], captured.io, {
        doctorRunner: { collect: () => healthyFacts() },
      }),
    ).resolves.toBe(0);

    const report = JSON.parse(captured.out.join("")) as { healthy: boolean; checks: unknown[] };

    expect(report.healthy).toBe(true);
    expect(report.checks).toHaveLength(7);
  });

  it("exits with the findings code when a check needs action", async () => {
    const captured = createIo();

    await expect(
      runWonderGuardCli(["doctor"], captured.io, {
        doctorRunner: { collect: () => ({ ...healthyFacts(), homeWritable: false }) },
      }),
    ).resolves.toBe(1);
    expect(captured.out.join("")).toContain("Action Needed");
  });

  it("maps an unexpected probe failure to the internal error code", async () => {
    const captured = createIo();

    await expect(
      runWonderGuardCli(["doctor"], captured.io, {
        doctorRunner: {
          collect: () => {
            throw new Error("probe exploded");
          },
        },
      }),
    ).resolves.toBe(3);
    expect(captured.err.join("")).toContain("probe exploded");
  });
});

describe("wonderguard migrate", () => {
  it("lists the migration in a dry run and writes nothing", async () => {
    const project = tempDir();

    mkdirSync(join(project, ".slopguard"), { recursive: true });
    writeFileSync(join(project, ".slopguard", "audit.json"), "{}\n", "utf8");

    const captured = createIo();

    await expect(
      runWonderGuardCli(["migrate", "--project", project, "--dry-run", "--json"], captured.io),
    ).resolves.toBe(0);

    const result = JSON.parse(captured.out.join("")) as { status: string; files: unknown[] };

    expect(result.status).toBe("dry_run");
    expect(result.files).toHaveLength(1);
    expect(captured.err).toEqual([]);
  });

  it("migrates for real and reports already_migrated on a second run", async () => {
    const project = tempDir();

    mkdirSync(join(project, ".slopguard"), { recursive: true });
    writeFileSync(join(project, ".slopguard", "audit.json"), "{}\n", "utf8");

    const first = createIo();
    await expect(
      runWonderGuardCli(["migrate", "--project", project, "--json"], first.io),
    ).resolves.toBe(0);
    expect(JSON.parse(first.out.join("")).status).toBe("migrated");

    const second = createIo();
    await expect(
      runWonderGuardCli(["migrate", "--project", project, "--json"], second.io),
    ).resolves.toBe(0);
    expect(JSON.parse(second.out.join("")).status).toBe("already_migrated");
  });

  it("refuses a project folder that does not exist", async () => {
    const captured = createIo();

    await expect(
      runWonderGuardCli(["migrate", "--project", join(tempDir(), "missing")], captured.io),
    ).resolves.toBe(2);
    expect(captured.err.join("")).toContain("--project");
  });
});

describe("wonderguard uninstall", () => {
  it("prints the exact dry-run plan and removes nothing", async () => {
    const home = tempDir();
    const env = { WONDERGUARD_HOME: home };

    recordManifestEntry(
      {
        kind: "file",
        path: join(home, "created-by-wonderguard.txt"),
        createdByPass: "8b",
        reversible: true,
        checksum: "abc",
        previousValue: null,
      },
      { env },
    );

    const captured = createIo(env);

    await expect(
      runWonderGuardCli(["uninstall", "--dry-run", "--json"], captured.io),
    ).resolves.toBe(0);

    const plan = JSON.parse(captured.out.join("")) as { total: number; lines: string[] };

    expect(plan.total).toBe(1);
    expect(plan.lines[0]).toContain("created-by-wonderguard.txt");
    expect(captured.err).toEqual([]);
  });

  it("refuses a destructive uninstall and still shows the safe plan", async () => {
    const captured = createIo({ WONDERGUARD_HOME: tempDir() });

    await expect(runWonderGuardCli(["uninstall"], captured.io)).resolves.toBe(2);

    expect(captured.out.join("")).toContain("Nothing was removed");
    expect(captured.err.join("")).toContain("--dry-run");
  });
});

describe("wonderguard slop forwarding", () => {
  it("forwards to the Module 1 help and keeps its exit code", async () => {
    const written: string[] = [];

    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
      written.push(String(chunk));
      return true;
    });

    const captured = createIo();

    await expect(runWonderGuardCli(["slop", "--help"], captured.io)).resolves.toBe(0);

    expect(written.join("")).toContain("slopguard <command>");
  });

  it("maps an unknown slop subcommand to the usage exit code", async () => {
    const captured = createIo();
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    await expect(runWonderGuardCli(["slop", "nonsense"], captured.io)).resolves.toBe(2);
  });
});

describe("slopguard deprecation shim", () => {
  it("prints one plain-English note on stderr and still runs the old command", () => {
    const result = spawnSync(process.execPath, [TSX_CLI, "src/cli/index.ts", "--help"], {
      cwd: PROJECT_ROOT,
      encoding: "utf8",
      timeout: 30_000,
    });

    expect(result.status).toBe(0);
    expect(result.stderr).toContain(
      "Note: 'slopguard' is now part of 'wonderguard'. Use 'wonderguard slop ...' going forward.",
    );
    expect(result.stdout).toContain("slopguard <command>");
  }, 30_000);
});
