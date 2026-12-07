import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SLOPGUARD_DEPRECATION_NOTE } from "@/cli/index";
import {
  AUDIT_SCHEMA_VERSION,
  EXIT_CODES,
  MAX_REGISTRY_RESPONSE_BYTES,
} from "@/lib/constants/security";
import {
  createLiveRegistryClient,
  RegistryClientError,
} from "@/lib/supply-chain/registry-client";
import type { AuditStore, SupplyChainScanReport } from "@/types/slopguard";

import { runCli } from "./helpers/cli-runner";

let workDirectory = "";

function writeManifest(directory: string, manifest: unknown): void {
  writeFileSync(join(directory, "package.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

function readAuditStore(directory: string): AuditStore {
  const raw = readFileSync(join(directory, ".slopguard", "audit.json"), "utf8");

  return JSON.parse(raw) as AuditStore;
}

function parseReport(stdout: string): SupplyChainScanReport {
  return JSON.parse(stdout) as SupplyChainScanReport;
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-cli-"));
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true });
});

describe("slopguard check", () => {
  it("is byte-identical across ten offline runs", () => {
    const outputs: string[] = [];

    for (let run = 0; run < 10; run += 1) {
      const result = runCli(["check", "react", "lodash", "--offline", "--json"], workDirectory);

      expect(result.status, result.stderr).toBe(EXIT_CODES.PASS);
      outputs.push(result.stdout);
    }

    const first = outputs[0] ?? "";

    expect(first.length).toBeGreaterThan(0);

    for (const output of outputs) {
      expect(output).toBe(first);
    }

    const report = parseReport(first);

    expect(report.command).toBe("check");
    expect(report.offline).toBe(true);
    expect(report.schemaVersion).toBe(AUDIT_SCHEMA_VERSION);
    expect(report.results.map((entry) => entry.packageName)).toEqual(["react", "lodash"]);
    expect(report.summary.highestScore).toBe(0);
    expect(report.exitCode).toBe(EXIT_CODES.PASS);
  }, 180_000);

  it("emits exactly one JSON document and nothing else on stdout", () => {
    const result = runCli(["check", "react", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(0);
    expect(result.stdout.trimStart().startsWith("{")).toBe(true);
    expect(result.stdout.trimEnd().endsWith("}")).toBe(true);

    const parsed = JSON.parse(result.stdout) as { summary: unknown };

    expect(typeof parsed.summary).toBe("object");
    expect(result.stdout.match(/"schemaVersion"/g)).toHaveLength(1);
  });

  it("blocks a non-existent package with exit code 1", () => {
    const result = runCli(
      ["check", "react-dom-router-pro-x", "--offline", "--json"],
      workDirectory,
    );

    expect(result.status).toBe(EXIT_CODES.POLICY_VIOLATION);

    const report = parseReport(result.stdout);
    const entry = report.results[0];

    expect(entry?.score).toBe(95);
    expect(entry?.severity).toBe("CRITICAL");
    expect(entry?.blocked).toBe(true);
    expect(entry?.signals[0]?.code).toBe("NON_EXISTENT_PACKAGE");
    expect(report.summary.blocked).toBe(1);
    expect(report.exitCode).toBe(EXIT_CODES.POLICY_VIOLATION);
  });

  it("rejects an invalid name locally with exit code 2", () => {
    const result = runCli(["check", "React-Bad", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("rejected");

    const report = parseReport(result.stdout);

    expect(report.rejected).toHaveLength(1);
    expect(report.rejected[0]?.reason.length).toBeGreaterThan(0);
    expect(report.summary.scanned).toBe(0);
    expect(report.summary.rejected).toBe(1);
    expect(report.exitCode).toBe(EXIT_CODES.RUNTIME_ERROR);
  });

  it("scans the valid names when one name is rejected", () => {
    const result = runCli(["check", "react", "../../etc/passwd", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);

    const report = parseReport(result.stdout);

    expect(report.results.map((entry) => entry.packageName)).toEqual(["react"]);
    expect(report.rejected).toHaveLength(1);
  });

  it("prints a human table without --json", () => {
    const result = runCli(["check", "react", "--offline"], workDirectory);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("PACKAGE");
    expect(result.stdout).toContain("SEVERITY");
    expect(result.stdout).toContain("react");
    expect(result.stderr).toContain("package(s) scored");
  });
});

describe("slopguard audit", () => {
  beforeEach(() => {
    writeManifest(workDirectory, {
      name: "fixture-app",
      version: "1.0.0",
      dependencies: { react: "^19.0.0", recat: "^1.0.0" },
      optionalDependencies: { zod: "^4.0.0" },
      devDependencies: { vitest: "^3.0.0" },
    });
  });

  it("scores dependencies and optionalDependencies but not devDependencies", () => {
    const result = runCli(["audit", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.POLICY_VIOLATION);

    const report = parseReport(result.stdout);

    expect(report.command).toBe("audit");
    expect(report.results.map((entry) => entry.packageName)).toEqual(["react", "recat", "zod"]);
    expect(report.summary.scanned).toBe(3);
    expect(report.summary.blocked).toBe(1);
  });

  it("persists records atomically and leaves no temporary file", () => {
    const result = runCli(["audit", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(1);
    expect(existsSync(join(workDirectory, ".slopguard", "audit.json"))).toBe(true);
    expect(existsSync(join(workDirectory, ".slopguard", "audit.json.tmp"))).toBe(false);

    const store = readAuditStore(workDirectory);

    expect(store.schemaVersion).toBe(AUDIT_SCHEMA_VERSION);
    expect(store.supplyChainScans).toHaveLength(3);
    expect(store.supplyChainScans.every((record) => record.source === "audit")).toBe(true);
    expect(store.supplyChainScans.every((record) => record.offline)).toBe(true);
    expect(store.secretScans).toEqual([]);
    expect(store.benchmarkRuns).toEqual([]);
    expect(store.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("accepts an explicit manifest path inside the repository", () => {
    writeFileSync(
      join(workDirectory, "alt-manifest.json"),
      `${JSON.stringify({ dependencies: { lodash: "^4.17.0" } })}\n`,
      "utf8",
    );

    const result = runCli(
      ["audit", "--manifest", "alt-manifest.json", "--offline", "--json"],
      workDirectory,
    );

    expect(result.status).toBe(EXIT_CODES.PASS);
    expect(parseReport(result.stdout).results[0]?.packageName).toBe("lodash");
  });

  it("rejects a traversal manifest path with exit code 2", () => {
    const result = runCli(
      ["audit", "--manifest", "../../outside-package.json", "--offline", "--json"],
      workDirectory,
    );

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("inside");
    expect(result.stdout).toBe("");
  });

  it("rejects an absolute manifest path outside the repository", () => {
    const outside = join(workDirectory, "..", "escape-package.json");
    const result = runCli(["audit", "--manifest", outside, "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("inside");
  });

  it("reports a missing manifest with exit code 2", () => {
    const result = runCli(["audit", "--manifest", "missing.json", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("no manifest found");
  });

  it("reports a malformed manifest with exit code 2", () => {
    writeFileSync(join(workDirectory, "broken.json"), "{ not json", "utf8");

    const result = runCli(["audit", "--manifest", "broken.json", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("not valid JSON");
  });

  it("rejects positional arguments", () => {
    const result = runCli(["audit", "react", "--offline", "--json"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("no positional arguments");
  });
});

describe("slopguard argument handling", () => {
  it("exits 2 with one stderr line for an invalid ui port", () => {
    const result = runCli(["ui", "--port", "0"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stdout).toBe("");

    const lines = result.stderr.trim().split("\n");

    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(SLOPGUARD_DEPRECATION_NOTE.trim());
    expect(lines[1]).toContain("port");
  });

  it("exits 2 for an unknown command", () => {
    const result = runCli(["frobnicate"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("unknown command");
  });

  it("exits 2 when no command is given", () => {
    const result = runCli([], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("a command is required");
  });

  it("exits 2 when check receives no package names", () => {
    const result = runCli(["check", "--offline"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).toContain("at least one package name");
  });

  it("exits 2 without a stack trace for an unknown option", () => {
    const result = runCli(["check", "react", "--nope"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.RUNTIME_ERROR);
    expect(result.stderr).not.toContain("    at ");
  });

  it("prints help on stdout with exit code 0", () => {
    const result = runCli(["--help"], workDirectory);

    expect(result.status).toBe(EXIT_CODES.PASS);
    expect(result.stdout).toContain("slopguard <command>");
    expect(result.stdout).toContain("--offline");
    expect(result.stderr.trim()).toBe(SLOPGUARD_DEPRECATION_NOTE.trim());
  });
});

const MIB = 1024 * 1024;

/** The retired 16 MiB cap, kept as a literal so the regression cannot silently return. */
const RETIRED_CAP_BYTES = 16_777_216;

describe("live registry response cap", () => {
  it("is 64 MiB and accepts a packument larger than the retired 16 MiB cap", async () => {
    expect(MAX_REGISTRY_RESPONSE_BYTES).toBe(67_108_864);

    const payload = JSON.stringify({
      "dist-tags": { latest: "19.3.1" },
      versions: { "19.3.1": { scripts: { postinstall: "echo build" } } },
      time: { "19.3.1": "2026-11-25T00:00:00.000Z" },
      maintainers: [{ name: "a" }, { name: "b" }, { name: "c" }],
      repository: { url: "git+https://github.com/facebook/react.git" },
      padding: "x".repeat(RETIRED_CAP_BYTES + 1),
    });

    expect(payload.length).toBeGreaterThan(RETIRED_CAP_BYTES);

    const client = createLiveRegistryClient({
      fetchImpl: (async () => new Response(payload, { status: 200 })) as typeof fetch,
    });

    const metadata = await client.fetchPackageMetadata("react");

    expect(metadata.version).toBe("19.3.1");
    expect(metadata.maintainerCount).toBe(3);
    expect(metadata.lifecycleScripts).toEqual({ postinstall: "echo build" });
  });

  it("aborts a streamed response that exceeds the cap", async () => {
    expect(MAX_REGISTRY_RESPONSE_BYTES).toBe(67_108_864);

    const chunkCount = 65; // 65 MiB: one MiB past the 64 MiB cap
    let emitted = 0;

    const client = createLiveRegistryClient({
      fetchImpl: (async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(controller) {
              if (emitted >= chunkCount) {
                controller.close();
                return;
              }

              emitted += 1;
              controller.enqueue(new Uint8Array(MIB).fill(0x20));
            },
          }),
          { status: 200 },
        )) as typeof fetch,
    });

    const failure = client.fetchPackageMetadata("next");

    await expect(failure).rejects.toBeInstanceOf(RegistryClientError);
    await expect(failure).rejects.toMatchObject({ code: "REGISTRY_RESPONSE_TOO_LARGE" });
  });
});
