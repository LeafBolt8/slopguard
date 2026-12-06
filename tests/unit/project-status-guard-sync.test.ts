import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { handleProjectShellGuard } from "@/lib/api/project-handler";
import { getProjectsProtectionStatus } from "@/lib/project/project-status";
import { getShellNpmGuardStatus, installShellNpmGuard } from "@/lib/project/shell-guard";
import type { ProjectsProtectionStatus, SystemTerminalGuardStatus } from "@/types/slopguard";

/**
 * The `/status` panel renders `GIT BASH` / `POWERSHELL` from
 * `SystemTerminalGuardStatus` and flips the button from `installed`. Both come
 * from the same body, so the action response must be the canonical shape or the
 * panel shows `Off` next to “Terminal protection is on”.
 */

const LOCAL_ORIGIN = "http://127.0.0.1:3011";
const HOST = "127.0.0.1:3011";

let workDirectory = "";
let baseDirectory = "";
let centralRoot = "";
let homeDirectory = "";
let psProfilePaths: string[] = [];

function guardRequest(action: "status" | "install"): Request {
  return new Request(`${LOCAL_ORIGIN}/api/project/shell-guard`, {
    method: "POST",
    headers: {
      host: HOST,
      origin: LOCAL_ORIGIN,
      "content-type": "application/json",
    },
    body: JSON.stringify({ action }),
  });
}

/** The status the page renders again after `router.refresh()`. */
function refreshedStatus(): ProjectsProtectionStatus {
  return getProjectsProtectionStatus({
    baseParentDir: baseDirectory,
    centralRoot,
    homeDir: homeDirectory,
    psProfilePaths,
  });
}

function install(): ReturnType<typeof installShellNpmGuard> {
  return installShellNpmGuard({ homeDir: homeDirectory, psProfilePaths });
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-guard-sync-"));
  baseDirectory = join(workDirectory, "projects");
  centralRoot = join(workDirectory, "central");
  homeDirectory = join(workDirectory, "home");
  psProfilePaths = [
    join(homeDirectory, "Documents", "WindowsPowerShell", "profile.ps1"),
    join(homeDirectory, "Documents", "PowerShell", "profile.ps1"),
  ];
  mkdirSync(baseDirectory, { recursive: true });
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("POST /api/project/shell-guard install response", () => {
  it("carries gitBashConfigured and powerShellConfigured, not the raw install shape", async () => {
    const result = await handleProjectShellGuard(guardRequest("install"), { install });
    const body = result.body as Partial<SystemTerminalGuardStatus>;

    expect(result.status).toBe(200);
    expect(body.installed).toBe(true);
    expect(body.gitBashConfigured).toBe(true);
    expect(body.powerShellConfigured).toBe(true);
    expect(body.bashProfilePath).toBe(join(homeDirectory, ".bashrc"));
  });

  it("equals the status the panel re-reads on refresh, so no label can disagree", async () => {
    const result = await handleProjectShellGuard(guardRequest("install"), { install });

    expect(result.body).toEqual({ ...refreshedStatus().shellGuard });
  });

  it("keeps the status branch canonical as well", async () => {
    install();

    const result = await handleProjectShellGuard(guardRequest("status"), {
      status: () => getShellNpmGuardStatus({ homeDir: homeDirectory, psProfilePaths }),
    });
    const body = result.body as Partial<SystemTerminalGuardStatus>;

    expect(result.status).toBe(200);
    expect(body.installed).toBe(true);
    expect(body.gitBashConfigured).toBe(true);
    expect(body.powerShellConfigured).toBe(true);
    expect(result.body).toEqual({ ...refreshedStatus().shellGuard });
  });
});
