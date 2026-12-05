import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  handleProjectAction,
  handleProjectBrowse,
  handleProjectDiscover,
} from "@/lib/api/project-handler";
import { SLOPGUARD_HOOK_MARKER } from "@/lib/constants/security";
import {
  discoverLocalProjects,
  executeProjectAction,
  openNativeFolderDialog,
  ProjectActionError,
  syncProjectAuditToCentral,
} from "@/lib/project/project-actions";
import { formatFriendlyActionError } from "@/lib/project/project-errors";
import type { ProjectActionResult, ProjectActionStep } from "@/types/slopguard";
import {
  isLoopbackBrowserUrl,
  openLoopbackBrowser,
  parseUiOpenFlag,
  resolveOpenBrowser,
  waitForUiReady,
} from "@/lib/ui/ui-server";

const ENDPOINT = "http://127.0.0.1:3009/api/project/action";
const LOCAL_ORIGIN = "http://127.0.0.1:3009";

let workDirectory = "";

function requestTo(
  endpoint: string,
  options: { origin?: string; body?: string; contentType?: string | null; method?: string } = {},
): Request {
  const headers: Record<string, string> = { host: "127.0.0.1:3009" };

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

  return new Request(endpoint, init);
}

function step(action: ProjectActionStep["action"], status: ProjectActionStep["status"]): ProjectActionStep {
  return { action, status, detail: "test" };
}

function fakeResult(): ProjectActionResult {
  return {
    projectName: "alpha",
    projectDir: "C:\\Projects\\alpha",
    steps: [step("audit", "completed")],
    overallBlocked: false,
  };
}

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), "slopguard-project-"));
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("openLoopbackBrowser", () => {
  it("accepts only http://127.0.0.1:<valid port>", () => {
    expect(isLoopbackBrowserUrl("http://127.0.0.1:3009")).toBe(true);
    expect(isLoopbackBrowserUrl("http://127.0.0.1:1")).toBe(true);
    expect(isLoopbackBrowserUrl("http://127.0.0.1:65535")).toBe(true);

    for (const invalid of [
      "http://localhost:3009",
      "https://127.0.0.1:3009",
      "http://127.0.0.1:0",
      "http://127.0.0.1:65536",
      "http://127.0.0.1:3009/",
      "http://127.0.0.1:3009/api/audit",
      "http://evil.example:3009",
      "file:///C:/Projects/slopguard",
      "",
    ]) {
      expect(isLoopbackBrowserUrl(invalid), invalid).toBe(false);
    }
  });

  it("opens an injected opener once for a loopback URL", () => {
    const opened: string[] = [];
    const opener = (url: string) => {
      opened.push(url);
    };

    expect(openLoopbackBrowser("http://127.0.0.1:3009", opener)).toBe(true);
    expect(opened).toEqual(["http://127.0.0.1:3009"]);
  });

  it("never calls the opener for anything else", () => {
    const opened: string[] = [];
    const opener = (url: string) => {
      opened.push(url);
    };

    expect(openLoopbackBrowser("https://evil.example", opener)).toBe(false);
    expect(openLoopbackBrowser("http://127.0.0.1:70000", opener)).toBe(false);
    expect(opened).toEqual([]);
  });
});

describe("open flag parsing", () => {
  it("defaults to opening and honours --no-open", () => {
    expect(resolveOpenBrowser(undefined)).toBe(true);
    expect(resolveOpenBrowser(true)).toBe(true);
    expect(resolveOpenBrowser(false)).toBe(false);

    expect(parseUiOpenFlag([])).toBe(true);
    expect(parseUiOpenFlag(["--open"])).toBe(true);
    expect(parseUiOpenFlag(["--no-open"])).toBe(false);
  });
});

describe("waitForUiReady", () => {
  it("returns true once the audit probe answers", async () => {
    const probed: string[] = [];
    const fetchImpl = (async (input: string | URL | Request) => {
      probed.push(String(input));
      return new Response("{}", { status: 200 });
    }) as typeof fetch;

    await expect(waitForUiReady("http://127.0.0.1:3009", { fetchImpl })).resolves.toBe(true);
    expect(probed).toEqual(["http://127.0.0.1:3009/api/audit"]);
  });

  it("stops at the deadline when the server never answers", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      throw new Error("ECONNREFUSED");
    }) as unknown as typeof fetch;

    await expect(
      waitForUiReady("http://127.0.0.1:3009", { fetchImpl, timeoutMs: 5, intervalMs: 1 }),
    ).resolves.toBe(false);
    expect(calls).toBeGreaterThan(0);
  });

  it("refuses a non-loopback URL without a request", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    await expect(waitForUiReady("http://evil.example:3009", { fetchImpl })).resolves.toBe(false);
    expect(calls).toBe(0);
  });
});

describe("discoverLocalProjects", () => {
  it("lists sibling projects alphabetically with their facts", () => {
    const base = join(workDirectory, "Projects");
    const alpha = join(base, "alpha");
    const beta = join(base, "beta");

    mkdirSync(join(alpha, "node_modules"), { recursive: true });
    writeFileSync(join(base, "README.md"), "not a project", "utf8");
    mkdirSync(beta, { recursive: true });
    execFileSync("git", ["init", "--quiet"], {
      cwd: beta,
      shell: false,
      stdio: "ignore",
    });
    writeFileSync(join(beta, "package.json"), "{}", "utf8");
    writeFileSync(
      join(beta, ".git", "hooks", "pre-commit"),
      `#!/usr/bin/env sh\n# ${SLOPGUARD_HOOK_MARKER}\n`,
      "utf8",
    );
    const projects = discoverLocalProjects(base);

    expect(projects.map((project) => project.name)).toEqual(["alpha", "beta"]);
    expect(projects[0]).toMatchObject({ path: alpha, hasPackageJson: false, hasGitRepo: false });
    expect(projects[1]).toMatchObject({
      path: beta,
      hasPackageJson: true,
      hasGitRepo: true,
      hookInstalled: true,
    });
  });

  it("skips node_modules and hidden git directories", () => {
    const base = join(workDirectory, "Projects");

    mkdirSync(join(base, "node_modules"), { recursive: true });
    mkdirSync(join(base, ".git"), { recursive: true });

    expect(discoverLocalProjects(base)).toEqual([]);
    expect(discoverLocalProjects(join(workDirectory, "missing"))).toEqual([]);
  });
});

describe("openNativeFolderDialog", () => {
  it("returns the selected folder from an injected runner", () => {
    const calls: { command: string; args: readonly string[] }[] = [];
    const runner = (command: string, args: readonly string[]) => {
      calls.push({ command, args });

      return "C:\\Projects\\alpha";
    };

    const result = openNativeFolderDialog("C:\\Projects", runner);

    expect(result).toEqual({ selectedPath: "C:\\Projects\\alpha", cancelled: false });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.command).toBe("powershell.exe");
    expect(calls[0]?.args).toContain("-NoProfile");
    expect(calls[0]?.args).toContain("-STA");
    expect(calls[0]?.args.join(" ")).toContain("FolderBrowserDialog");
    expect(calls[0]?.args[calls[0].args.length - 1]).toBe("C:\\Projects");
  });

  it("reports an empty selection as a cancellation", () => {
    const runner = () => "   \n";

    expect(openNativeFolderDialog(undefined, runner)).toEqual({
      selectedPath: null,
      cancelled: true,
    });
  });
});

describe("executeProjectAction", () => {
  function project(files: { packageJson?: string; git?: boolean; unrelatedHook?: boolean }): string {
    const projectDirectory = join(workDirectory, `project-${String(Math.random()).slice(2)}`);

    mkdirSync(projectDirectory, { recursive: true });

    if (files.packageJson !== undefined) {
      writeFileSync(join(projectDirectory, "package.json"), files.packageJson, "utf8");
    }

    if (files.git === true) {
      execFileSync("git", ["init", "--quiet"], {
        cwd: projectDirectory,
        shell: false,
        stdio: "ignore",
      });

      if (files.unrelatedHook === true) {
        writeFileSync(
          join(projectDirectory, ".git", "hooks", "pre-commit"),
          "#!/usr/bin/env sh\necho unrelated\n",
          "utf8",
        );
      }
    }

    return projectDirectory;
  }

  it("rejects a missing or reserved project directory", async () => {
    await expect(
      executeProjectAction({ projectDir: "", action: "audit" }),
    ).rejects.toBeInstanceOf(ProjectActionError);

    await expect(
      executeProjectAction({ projectDir: "\\\\server\\share", action: "audit" }),
    ).rejects.toBeInstanceOf(ProjectActionError);

    await expect(
      executeProjectAction({ projectDir: join(workDirectory, "NUL"), action: "audit" }),
    ).rejects.toBeInstanceOf(ProjectActionError);

    await expect(
      executeProjectAction({ projectDir: join(workDirectory, "missing"), action: "audit" }),
    ).rejects.toBeInstanceOf(ProjectActionError);
  });

  it("audits a manifest offline and blocks nothing", async () => {
    const projectDirectory = project({ packageJson: '{"dependencies":{"react":"19.3.1"}}' });
    const result = await executeProjectAction({ projectDir: projectDirectory, action: "audit" });

    expect(result.steps).toHaveLength(1);
    expect(result.steps[0]?.action).toBe("audit");
    expect(result.steps[0]?.status).toBe("completed");
    expect(result.overallBlocked).toBe(false);
  });

  it("skips staged scanning and hook installation without a git repository", async () => {
    const projectDirectory = project({ packageJson: "{}" });
    const result = await executeProjectAction({ projectDir: projectDirectory, action: "protect" });

    expect(result.steps.map((entry) => entry.status)).toEqual([
      "completed",
      "skipped",
      "skipped",
    ]);
  });

  it("protects a git project end to end", async () => {
    const projectDirectory = project({ packageJson: "{}", git: true });
    const result = await executeProjectAction({ projectDir: projectDirectory, action: "protect" });

    expect(result.projectName).toBe(projectDirectory.split(/[\\\\/]/).pop());
    expect(result.steps.map((entry) => entry.action)).toEqual([
      "audit",
      "scan-staged",
      "install-hook",
    ]);
    expect(result.steps.map((entry) => entry.status)).toEqual([
      "completed",
      "completed",
      "completed",
    ]);
    expect(result.overallBlocked).toBe(false);
  });

  it("replaces an unrelated hook only when forced", async () => {
    const projectDirectory = project({ packageJson: "{}", git: true, unrelatedHook: true });

    const guarded = await executeProjectAction({
      projectDir: projectDirectory,
      action: "install-hook",
    });

    expect(guarded.steps[0]?.status).toBe("blocked");

    const forced = await executeProjectAction({
      projectDir: projectDirectory,
      action: "install-hook",
      force: true,
    });

    expect(forced.steps[0]?.status).toBe("completed");
  });

  it("skips audit when there is no manifest", async () => {
    const projectDirectory = join(workDirectory, "empty");
    mkdirSync(projectDirectory, { recursive: true });

    const result = await executeProjectAction({ projectDir: projectDirectory, action: "audit" });

    expect(result.steps[0]).toMatchObject({ status: "skipped" });
  });

  it("mirrors a project audit into the central store, once", async () => {
    const projectDirectory = project({
      packageJson: '{"dependencies":{"react":"19.3.1"}}',
    });
    const centralRoot = join(workDirectory, "central");

    await executeProjectAction({
      projectDir: projectDirectory,
      action: "audit",
      centralRoot,
    });

    const readCentral = (): { supplyChainScans: { packageName: string }[] } =>
      JSON.parse(
        readFileSync(join(centralRoot, ".slopguard", "audit.json"), "utf8"),
      ) as { supplyChainScans: { packageName: string }[] };

    const first = readCentral();

    expect(first.supplyChainScans.map((scan) => scan.packageName)).toContain("react");

    expect(syncProjectAuditToCentral(projectDirectory, centralRoot)).toBe(false);
    expect(readCentral().supplyChainScans).toHaveLength(first.supplyChainScans.length);
  });
});

describe("project handler", () => {
  it("refuses a foreign origin with 403", () => {
    const discover = handleProjectDiscover(
      requestTo("http://127.0.0.1:3009/api/project/discover", {
        method: "GET",
        origin: "https://evil.example",
      }),
    );

    expect(discover.status).toBe(403);
  });

  it("discovers projects on GET only", () => {
    const projects = [
      {
        name: "alpha",
        path: "C:\\Projects\\alpha",
        hasPackageJson: true,
        hasGitRepo: true,
        hookInstalled: false,
      },
    ];

    const result = handleProjectDiscover(
      requestTo("http://127.0.0.1:3009/api/project/discover", {
        method: "GET",
        origin: LOCAL_ORIGIN,
      }),
      { discover: () => projects },
    );

    expect(result.status).toBe(200);
    expect(result.body["projects"]).toEqual(projects);
  });

  it("refuses a non-JSON content type with 415", async () => {
    const action = await handleProjectAction(
      requestTo(ENDPOINT, { contentType: "text/plain", body: "{}" }),
      { execute: async () => fakeResult() },
    );
    const browse = await handleProjectBrowse(
      requestTo("http://127.0.0.1:3009/api/project/browse", {
        contentType: "text/plain",
        body: "{}",
      }),
      { browse: () => ({ selectedPath: null, cancelled: true }) },
    );

    expect(action.status).toBe(415);
    expect(browse.status).toBe(415);
  });

  it("refuses a bad payload with 400", async () => {
    const missingAction = await handleProjectAction(
      requestTo(ENDPOINT, { body: JSON.stringify({ projectDir: "C:\\Projects\\alpha" }) }),
      { execute: async () => fakeResult() },
    );
    const badAction = await handleProjectAction(
      requestTo(ENDPOINT, {
        body: JSON.stringify({ projectDir: "C:\\Projects\\alpha", action: "delete" }),
      }),
      { execute: async () => fakeResult() },
    );
    const uncPath = await handleProjectAction(
      requestTo(ENDPOINT, {
        body: JSON.stringify({ projectDir: "\\\\server\\share", action: "audit" }),
      }),
    );

    expect(missingAction.status).toBe(400);
    expect(badAction.status).toBe(400);
    expect(uncPath.status).toBe(400);
  });

  it("returns 200 with the injected action result", async () => {
    const result = await handleProjectAction(
      requestTo(ENDPOINT, {
        origin: LOCAL_ORIGIN,
        body: JSON.stringify({ projectDir: "C:\\Projects\\alpha", action: "protect" }),
      }),
      { execute: async () => fakeResult() },
    );

    expect(result.status).toBe(200);
    expect(result.body["overallBlocked"]).toBe(false);
    expect(result.body["steps"]).toEqual([step("audit", "completed")]);
  });

  it("returns the selected path from an injected folder picker", async () => {
    const result = await handleProjectBrowse(
      requestTo("http://127.0.0.1:3009/api/project/browse", { origin: LOCAL_ORIGIN }),
      { browse: () => ({ selectedPath: "C:\\Projects\\beta", cancelled: false }) },
    );

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ selectedPath: "C:\\Projects\\beta", cancelled: false });
  });
});

describe("formatFriendlyActionError", () => {
  it("translates a byte-limit failure into plain English", () => {
    const message = formatFriendlyActionError(
      "registry response exceeded 67108864 bytes",
    );

    expect(message).toContain("download limit");
    expect(message.toLowerCase()).not.toContain("bytes");
  });

  it("translates a network failure into plain English", () => {
    expect(formatFriendlyActionError("fetch failed")).toContain("internet connection");
    expect(formatFriendlyActionError("request timed out after 5000 ms")).toContain(
      "internet connection",
    );
  });

  it("falls back to plain guidance for an unknown failure", () => {
    expect(formatFriendlyActionError("something odd happened")).toContain(
      "exact detail is shown below",
    );
  });
});
