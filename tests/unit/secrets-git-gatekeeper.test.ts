import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { installPreCommitHook, HookInstallError } from "@/lib/secrets/hook-installer";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

const SECRETS_DIRECTORY = join(PROJECT_ROOT, "src", "lib", "secrets");

const HIGH_ENTROPY_PASSWORD = "Zx9Qm2Lp7Rt4Vw8Yb6Nc3Kd5";
const GITHUB_TOKEN = "ghp_9f8e7d6c5b4a39281706f5e4d3c2b1a0987654";

let repoRoot = "";

function git(args: readonly string[], cwd: string): string {
  return execFileSync("git", [...args], { cwd, encoding: "utf8", shell: false });
}

function commit(cwd: string, message: string): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(
    "git",
    ["-c", "commit.gpgsign=false", "commit", "-m", message],
    { cwd, encoding: "utf8", env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
  );

  return {
    status: result.status ?? -1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function readStore(cwd: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(cwd, ".slopguard", "audit.json"), "utf8")) as Record<
    string,
    unknown
  >;
}

beforeEach(() => {
  repoRoot = mkdtempSync(join(tmpdir(), "slopguard-hook-"));
  git(["init", "-b", "main"], repoRoot);
  git(["config", "user.email", "executor@slopguard.test"], repoRoot);
  git(["config", "user.name", "SlopGuard Executor"], repoRoot);
});

afterEach(() => {
  rmSync(repoRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
});

describe("installPreCommitHook", () => {
  it("writes an executable POSIX hook that gates secrets and a staged package.json", () => {
    const result = installPreCommitHook({ repoRoot });
    const script = readFileSync(result.hookPath, "utf8");

    expect(result.overwritten).toBe(false);
    expect(existsSync(result.hookPath)).toBe(true);
    expect(script.startsWith("#!/usr/bin/env sh\n")).toBe(true);
    expect(script).toContain("slopguard_run scan-staged");
    expect(script).toContain("git diff --cached --name-only");
    expect(script).toContain("slopguard_run audit --manifest package.json");
    expect(script).toContain("git commit --no-verify");
    expect(script.endsWith("\n")).toBe(true);
    expect(script.includes("\r")).toBe(false);
  });

  it("refreshes its own hook without complaining", () => {
    installPreCommitHook({ repoRoot });
    const second = installPreCommitHook({ repoRoot });

    expect(second.overwritten).toBe(true);
  });

  it("refuses to replace an unrelated hook without force", () => {
    const hooksDirectory = join(repoRoot, ".git", "hooks");
    const hookPath = join(hooksDirectory, "pre-commit");
    rmSync(hookPath, { force: true });
    writeFileSync(hookPath, "#!/usr/bin/env sh\necho custom\n", "utf8");

    expect(() => installPreCommitHook({ repoRoot })).toThrow(HookInstallError);

    const forced = installPreCommitHook({ repoRoot, force: true });
    const script = readFileSync(forced.hookPath, "utf8");

    expect(forced.overwritten).toBe(true);
    expect(script).toContain("SlopGuard pre-commit gatekeeper");
    expect(script).not.toContain("echo custom");
  });

  it("fails with a clear error outside a git repository", () => {
    const bare = mkdtempSync(join(tmpdir(), "slopguard-nogit-"));

    try {
      expect(() => installPreCommitHook({ repoRoot: bare })).toThrow(HookInstallError);
    } finally {
      rmSync(bare, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
    }
  });
});

describe("pre-commit hook on a real repository", () => {
  it("blocks a staged .env carrying a secret and persists only redacted previews", () => {
    installPreCommitHook({ repoRoot });

    writeFileSync(
      join(repoRoot, ".env"),
      `DB_PASSWORD=${HIGH_ENTROPY_PASSWORD}\nGITHUB_TOKEN=${GITHUB_TOKEN}\n`,
      "utf8",
    );
    git(["add", ".env"], repoRoot);

    const result = commit(repoRoot, "test");

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toContain("SG-SEC");

    const store = readStore(repoRoot);
    const scans = store["secretScans"] as {
      blocked: boolean;
      blockedFiles: string[];
      findings: { preview: string; ruleId: string }[];
    }[];

    expect(scans).toHaveLength(1);
    expect(scans[0]?.blocked).toBe(true);
    expect(scans[0]?.blockedFiles).toEqual([".env"]);
    expect(scans[0]?.findings.length).toBeGreaterThanOrEqual(2);

    const serialized = JSON.stringify(store);

    expect(serialized).not.toContain(HIGH_ENTROPY_PASSWORD);
    expect(serialized).not.toContain(GITHUB_TOKEN);

    for (const finding of scans[0]?.findings ?? []) {
      expect(finding.preview).toMatch(/^\S{0,4}\.\.\.\S{0,4}$/);
    }
  });

  it("allows a staged .env.example of dummy shapes", () => {
    installPreCommitHook({ repoRoot });

    writeFileSync(
      join(repoRoot, ".env.example"),
      "API_KEY=your_api_key_here\nDB_PASSWORD=changeme\n",
      "utf8",
    );
    git(["add", ".env.example"], repoRoot);

    const result = commit(repoRoot, "docs");

    expect(result.status, result.stderr).toBe(0);

    const list = git(["show", "--name-only", "--pretty=format:"], repoRoot);

    expect(list).toContain(".env.example");
  });

  it("allows a clean source commit through the hook", () => {
    installPreCommitHook({ repoRoot });

    writeFileSync(join(repoRoot, "index.ts"), "export const answer = 42;\n", "utf8");
    git(["add", "index.ts"], repoRoot);

    expect(commit(repoRoot, "feat").status).toBe(0);
  });
});

describe("subprocess hardening (static)", () => {
  it("uses execFileSync with shell: false and never execSync or shell: true", () => {
    const files = readdirSync(SECRETS_DIRECTORY).filter((name) => name.endsWith(".ts"));
    const sources = files.map((name) => readFileSync(join(SECRETS_DIRECTORY, name), "utf8"));
    const joined = sources.join("\n");

    expect(files.length).toBeGreaterThanOrEqual(6);
    expect(joined).toContain("execFileSync(");
    expect(joined).toMatch(/shell:\s*false/);
    expect(joined).not.toMatch(/(^|[^A-Za-z])execSync\(/);
    expect(joined).not.toMatch(/shell:\s*true/);
    expect(joined).not.toContain("execSync");
  });
});
