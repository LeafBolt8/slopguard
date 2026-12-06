import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleProjectShellGuard } from "@/lib/api/project-handler";
import { ensureProjectAgentGuard } from "@/lib/project/project-actions";
import {
  getShellNpmGuardStatus,
  installShellNpmGuard,
  type ShellNpmGuardStatus,
} from "@/lib/project/shell-guard";
import { installPreCommitHook } from "@/lib/secrets/hook-installer";

const ENDPOINT = "http://127.0.0.1:3011/api/project/shell-guard";
const LOCAL_ORIGIN = "http://127.0.0.1:3011";

let sandbox = "";

function shellGuardRequest(
  options: { origin?: string; contentType?: string | null; body?: string; method?: string } = {},
): Request {
  const headers: Record<string, string> = { host: "127.0.0.1:3011" };

  if (options.origin !== undefined) {
    headers["origin"] = options.origin;
  }

  const method = options.method ?? "POST";
  const init: RequestInit = { method, headers };

  if (method !== "GET" && method !== "HEAD") {
    const contentType = options.contentType === undefined ? "application/json" : options.contentType;

    if (contentType !== null) {
      headers["content-type"] = contentType;
    }

    init.body = options.body ?? "{}";
  }

  return new Request(ENDPOINT, init);
}

const INSTALLED_STATUS: ShellNpmGuardStatus = {
  bashProfilePath: "/home/tester/.bashrc",
  bashInstalled: true,
  powershellProfiles: [],
  installed: true,
};

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "slopguard-shell-guard-"));
});

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("installShellNpmGuard", () => {
  it("installs idempotent Git Bash and PowerShell blocks and keeps existing lines", () => {
    const homeDir = join(sandbox, "home");
    mkdirSync(homeDir, { recursive: true });
    writeFileSync(join(homeDir, ".bashrc"), "alias ll='ls -la'\n", "utf8");

    const first = installShellNpmGuard({ homeDir });

    expect(first.bashInstalled).toBe(true);
    expect(first.powershellProfiles).toHaveLength(2);
    expect(first.powershellProfiles.every((profile) => profile.installed)).toBe(true);
    expect(first.installed).toBe(true);
    expect(first.writtenPaths).toHaveLength(3);

    const bashrc = readFileSync(join(homeDir, ".bashrc"), "utf8");
    const powershellProfile = readFileSync(
      join(homeDir, "Documents", "PowerShell", "Microsoft.PowerShell_profile.ps1"),
      "utf8",
    );

    expect(bashrc).toContain("alias ll='ls -la'");
    expect(bashrc).toContain("npx --no-install tsx");
    expect(bashrc).toContain("check $__slopguard_packages --json");
    expect(bashrc).toContain('command npm "$@"');
    expect(powershellProfile).toContain("npm.cmd");
    expect(powershellProfile).toContain("check @slopguardPackages --json");

    const second = installShellNpmGuard({ homeDir });

    expect(second.writtenPaths).toEqual([]);
    expect(readFileSync(join(homeDir, ".bashrc"), "utf8").split(">>> slopguard-npm-guard >>>")).toHaveLength(2);
    expect(
      readFileSync(
        join(homeDir, "Documents", "PowerShell", "Microsoft.PowerShell_profile.ps1"),
        "utf8",
      ).split(">>> slopguard-npm-guard >>>"),
    ).toHaveLength(2);
  });

  it("reports nothing turned on before an install", () => {
    const homeDir = join(sandbox, "empty-home");
    mkdirSync(homeDir, { recursive: true });

    const status = getShellNpmGuardStatus({ homeDir });

    expect(status.installed).toBe(false);
    expect(status.bashInstalled).toBe(false);
    expect(status.powershellProfiles.every((profile) => profile.installed)).toBe(false);
  });
});

describe("ensureProjectAgentGuard", () => {
  it("creates AGENTS.md and refreshes its block without clobbering project notes", () => {
    const projectDir = join(sandbox, "project");
    mkdirSync(projectDir, { recursive: true });
    writeFileSync(join(projectDir, "AGENTS.md"), "# Project notes\n\nKeep tests hermetic.\n", "utf8");

    const first = ensureProjectAgentGuard(projectDir);
    const second = ensureProjectAgentGuard(projectDir);
    const content = readFileSync(join(projectDir, "AGENTS.md"), "utf8");

    expect(first.changed).toBe(true);
    expect(second.changed).toBe(false);
    expect(content).toContain("Keep tests hermetic.");
    expect(content).toContain("npm install");
    expect(content).toContain("exit");
    expect(content.split("<!-- slopguard:start -->")).toHaveLength(2);
  });

  it("creates AGENTS.md when the project has none", () => {
    const projectDir = join(sandbox, "bare-project");
    mkdirSync(projectDir, { recursive: true });

    ensureProjectAgentGuard(projectDir);

    expect(existsSync(join(projectDir, "AGENTS.md"))).toBe(true);
  });
});

describe("installPreCommitHook package.json audit", () => {
  it("runs the dependency audit only for a staged package.json", () => {
    const repoRoot = join(sandbox, "hook-repo");
    mkdirSync(repoRoot, { recursive: true });
    execFileSync("git", ["init", "-b", "main"], { cwd: repoRoot, shell: false });

    const result = installPreCommitHook({ repoRoot });
    const script = readFileSync(result.hookPath, "utf8");

    expect(script).toContain("slopguard_run scan-staged || exit $?");
    expect(script).toContain("git diff --cached --name-only | grep -qF 'package.json'");
    expect(script).toContain("slopguard_run audit --manifest package.json || exit $?");
  });
});

describe("handleProjectShellGuard", () => {
  it("refuses a foreign origin with 403", async () => {
    const result = await handleProjectShellGuard(
      shellGuardRequest({ origin: "https://evil.example" }),
    );

    expect(result.status).toBe(403);
  });

  it("refuses a non-JSON body with 415", async () => {
    const result = await handleProjectShellGuard(
      shellGuardRequest({ contentType: "text/plain" }),
    );

    expect(result.status).toBe(415);
  });

  it("refuses an unknown action with 400", async () => {
    const result = await handleProjectShellGuard(
      shellGuardRequest({ body: JSON.stringify({ action: "delete" }) }),
    );

    expect(result.status).toBe(400);
  });

  it("reads status and installs through injected functions", async () => {
    const status = await handleProjectShellGuard(
      shellGuardRequest({ origin: LOCAL_ORIGIN, body: JSON.stringify({ action: "status" }) }),
      { status: () => INSTALLED_STATUS },
    );
    const install = await handleProjectShellGuard(
      shellGuardRequest({ origin: LOCAL_ORIGIN, body: JSON.stringify({ action: "install" }) }),
      { install: () => INSTALLED_STATUS },
    );

    // The HTTP body is `SystemTerminalGuardStatus`, the shape the `/status`
    // panel renders; the profile-level `bashInstalled` name stays internal.
    expect(status.status).toBe(200);
    expect(status.body["installed"]).toBe(true);
    expect(status.body["gitBashConfigured"]).toBe(true);
    expect(status.body["powerShellConfigured"]).toBe(false);
    expect(install.status).toBe(200);
    expect(install.body["gitBashConfigured"]).toBe(true);
    expect(install.body["bashInstalled"]).toBeUndefined();
  });
});
