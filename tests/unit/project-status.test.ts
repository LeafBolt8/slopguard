import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleProjectStatus } from "@/lib/api/project-handler";
import { GET as getStatusRoute } from "@/app/api/project/status/route";
import {
  PROJECT_AGENT_GUARD_MARKER_END,
  PROJECT_AGENT_GUARD_MARKER_START,
  SLOPGUARD_HOOK_MARKER,
} from "@/lib/constants/security";
import {
  getProjectsProtectionStatus,
  NEEDS_REFRESH_HEADLINE,
  PROTECTED_HEADLINE,
  UNPROTECTED_HEADLINE,
} from "@/lib/project/project-status";
import type { ProjectsProtectionStatus } from "@/types/slopguard";

const PACKAGE_AUDIT_LINE = "audit --manifest package.json";

let workDirectory = "";
let baseDirectory = "";
let centralRoot = "";
let homeDirectory = "";

function writeHook(projectDirectory: string, withPackageAudit: boolean): void {
  mkdirSync(join(projectDirectory, ".git", "hooks"), { recursive: true });
  writeFileSync(
    join(projectDirectory, ".git", "hooks", "pre-commit"),
    [
      "#!/usr/bin/env sh",
      `# ${SLOPGUARD_HOOK_MARKER}`,
      withPackageAudit ? PACKAGE_AUDIT_LINE : "npx tsx src/cli/index.ts scan-staged",
    ].join("\n"),
    "utf8",
  );
}

function writeAgentGuard(projectDirectory: string): void {
  writeFileSync(
    join(projectDirectory, "AGENTS.md"),
    `${PROJECT_AGENT_GUARD_MARKER_START}\n## SlopGuard rule\n${PROJECT_AGENT_GUARD_MARKER_END}\n`,
    "utf8",
  );
}

function writeAudit(projectDirectory: string, scannedAt: string): void {
  mkdirSync(join(projectDirectory, ".slopguard"), { recursive: true });
  writeFileSync(
    join(projectDirectory, ".slopguard", "audit.json"),
    JSON.stringify({
      schemaVersion: "1.0.0",
      createdAt: scannedAt,
      updatedAt: scannedAt,
      supplyChainScans: [
        {
          id: "scan-1",
          scannedAt,
          source: "audit",
          offline: true,
          packageName: "react",
          version: "19.3.1",
          score: 0,
          severity: "LOW",
          blocked: false,
          signals: [],
          typosquatTarget: null,
          levenshteinDistance: null,
        },
      ],
      secretScans: [],
      benchmarkRuns: [],
    }),
    "utf8",
  );
}

function project(name: string): string {
  const projectDirectory = join(baseDirectory, name);

  mkdirSync(projectDirectory, { recursive: true });

  return projectDirectory;
}

function readStatus(): ProjectsProtectionStatus {
  return getProjectsProtectionStatus({
    baseParentDir: baseDirectory,
    centralRoot,
    homeDir: homeDirectory,
    psProfilePaths: [],
  });
}

function findProject(status: ProjectsProtectionStatus, name: string) {
  const entry = status.projects.find((candidate) => candidate.name === name);

  if (entry === undefined) {
    throw new Error(`project ${name} was not discovered`);
  }

  return entry;
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-status-"));
  baseDirectory = join(workDirectory, "projects");
  centralRoot = join(workDirectory, "central");
  homeDirectory = join(workDirectory, "home");
  mkdirSync(baseDirectory, { recursive: true });
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("getProjectsProtectionStatus", () => {
  it("classifies a fully configured project as PROTECTED", () => {
    const alpha = project("alpha");
    writeFileSync(join(alpha, "package.json"), '{"dependencies":{}}', "utf8");
    writeHook(alpha, true);
    writeAgentGuard(alpha);
    writeAudit(alpha, new Date(Date.now() + 60_000).toISOString());

    const [entry] = readStatus().projects;

    expect(entry).toBeDefined();
    expect(entry?.hookStatus).toBe("UP_TO_DATE");
    expect(entry?.hasAgentGuard).toBe(true);
    expect(entry?.packageJsonChangedSinceScan).toBe(false);
    expect(entry?.protectionLevel).toBe("PROTECTED");
    expect(entry?.statusHeadline).toBe(PROTECTED_HEADLINE);
    expect(entry?.rerunAdvice.needed).toBe(false);
    expect(entry?.rerunAdvice.reasons).toEqual([]);
    expect(entry?.lastScanSummary).toEqual({
      totalPackages: 1,
      blockedPackages: 0,
      highestScore: 0,
      secretFindings: 0,
    });
  });

  it("needs a refresh when the commit hook predates the package.json audit", () => {
    const beta = project("beta");
    writeFileSync(join(beta, "package.json"), "{}", "utf8");
    writeHook(beta, false);
    writeAgentGuard(beta);
    writeAudit(beta, new Date(Date.now() + 60_000).toISOString());

    const entry = findProject(readStatus(), "beta");

    expect(entry.hookStatus).toBe("OUTDATED");
    expect(entry.protectionLevel).toBe("NEEDS_REFRESH");
    expect(entry.statusHeadline).toBe(NEEDS_REFRESH_HEADLINE);
    expect(entry.rerunAdvice.needed).toBe(true);
    expect(entry.rerunAdvice.reasons).toContain(
      "Commit safety hook is using an older version — refresh to include package.json checks.",
    );
  });

  it("needs a refresh when the AGENTS.md rule is missing", () => {
    const gamma = project("gamma");
    writeFileSync(join(gamma, "package.json"), "{}", "utf8");
    writeHook(gamma, true);
    writeAudit(gamma, new Date(Date.now() + 60_000).toISOString());

    const entry = findProject(readStatus(), "gamma");

    expect(entry.hasAgentGuard).toBe(false);
    expect(entry.protectionLevel).toBe("NEEDS_REFRESH");
    expect(entry.rerunAdvice.reasons).toContain(
      "Missing the automatic AGENTS.md rule for AI coding tools.",
    );
  });

  it("needs a refresh when package.json changed after the last scan", () => {
    const delta = project("delta");
    writeHook(delta, true);
    writeAgentGuard(delta);
    writeAudit(delta, new Date(Date.now() - 86_400_000).toISOString());
    writeFileSync(join(delta, "package.json"), '{"dependencies":{}}', "utf8");

    const entry = findProject(readStatus(), "delta");

    expect(entry.packageJsonChangedSinceScan).toBe(true);
    expect(entry.protectionLevel).toBe("NEEDS_REFRESH");
    expect(entry.rerunAdvice.reasons).toContain(
      "New packages were added to package.json since your last safety check.",
    );
  });

  it("classifies an untouched folder as UNPROTECTED", () => {
    const epsilon = project("epsilon");
    writeFileSync(join(epsilon, "package.json"), "{}", "utf8");

    const entry = findProject(readStatus(), "epsilon");

    expect(entry.hookStatus).toBe("NO_GIT");
    expect(entry.hasAgentGuard).toBe(false);
    expect(entry.lastScanAt).toBeNull();
    expect(entry.lastScanSummary).toBeNull();
    expect(entry.protectionLevel).toBe("UNPROTECTED");
    expect(entry.statusHeadline).toBe(UNPROTECTED_HEADLINE);
    expect(entry.rerunAdvice.needed).toBe(true);
    expect(entry.rerunAdvice.reasons[0]).toBe(
      "No automatic protection has been turned on for this folder yet.",
    );
  });

  it("lists projects alphabetically and reports the terminal guard per shell", () => {
    project("zeta");
    project("alpha");

    const status = readStatus();

    expect(status.projects.map((entry) => entry.name)).toEqual(["alpha", "zeta"]);
    expect(status.shellGuard.installed).toBe(false);
    expect(status.shellGuard.gitBashConfigured).toBe(false);
    expect(status.shellGuard.powerShellConfigured).toBe(false);
  });

  it("reads a central mirror record without inventing a scan for others", () => {
    const eta = project("eta");
    writeFileSync(join(eta, "package.json"), "{}", "utf8");
    const scannedAt = new Date(Date.now() - 60_000).toISOString();

    writeAudit(eta, scannedAt);
    // The central mirror keeps the same ids, so it can only corroborate.
    mkdirSync(join(centralRoot, ".slopguard"), { recursive: true });
    writeFileSync(
      join(centralRoot, ".slopguard", "audit.json"),
      JSON.stringify({
        schemaVersion: "1.0.0",
        createdAt: scannedAt,
        updatedAt: scannedAt,
        supplyChainScans: [
          {
            id: "scan-1",
            scannedAt,
            source: "audit",
            offline: true,
            packageName: "react",
            version: "19.3.1",
            score: 0,
            severity: "LOW",
            blocked: false,
            signals: [],
            typosquatTarget: null,
            levenshteinDistance: null,
          },
        ],
        secretScans: [],
        benchmarkRuns: [],
      }),
      "utf8",
    );

    const entry = findProject(readStatus(), "eta");

    expect(entry.lastScanAt).not.toBeNull();
    expect(entry.lastScanSummary?.totalPackages).toBe(1);
    expect(entry.protectionLevel).toBe("NEEDS_REFRESH");
  });
});

describe("GET /api/project/status", () => {
  const payload: ProjectsProtectionStatus = {
    shellGuard: {
      installed: true,
      gitBashConfigured: true,
      powerShellConfigured: false,
      bashProfilePath: "C:\\Users\\test\\.bashrc",
      powershellProfiles: [],
    },
    projects: [],
  };

  it("answers a loopback request with the injected status", () => {
    const request = new Request("http://127.0.0.1:3011/api/project/status", {
      method: "GET",
      headers: { host: "127.0.0.1:3011" },
    });
    const result = handleProjectStatus(request, { status: () => payload });

    expect(result.status).toBe(200);
    expect(result.body).toEqual(payload);
  });

  it("refuses a foreign host and a non-GET method", () => {
    const foreign = handleProjectStatus(
      new Request("http://evil.example/api/project/status", {
        method: "GET",
        headers: { host: "evil.example" },
      }),
      { status: () => payload },
    );
    const posted = handleProjectStatus(
      new Request("http://127.0.0.1:3011/api/project/status", {
        method: "POST",
        headers: { host: "127.0.0.1:3011" },
      }),
      { status: () => payload },
    );

    expect(foreign.status).toBe(403);
    expect(posted.status).toBe(405);
  });

  it("serves the route with Cache-Control: no-store", async () => {
    const response = getStatusRoute(
      new Request("http://evil.example/api/project/status", {
        method: "GET",
        headers: { host: "evil.example" },
      }),
    );

    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
