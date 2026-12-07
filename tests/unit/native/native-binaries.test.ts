import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  CSC_PATH,
  compileNativeBinaries,
  inspectFileStreams,
  listLocalSockets,
  runNativeHelper,
  verifyFileTrust,
  type NativeBinaryBuild,
} from "@/lib/native/native-bridge";

const PROJECT_ROOT = process.cwd();
const NATIVE_DIR = join(PROJECT_ROOT, "native");
const WONDER_SOURCE = join(NATIVE_DIR, "WonderGuard.cs");
const HELPER_SOURCE = join(NATIVE_DIR, "WgHelper.cs");
const NEXT_BIN = join(PROJECT_ROOT, "node_modules", "next", "dist", "bin", "next");
const HEALTH_NONCE = "pass8c";
const LAUNCH_PORT = 3016;

let build: NativeBinaryBuild;
let buildDir = "";
let workDir = "";
const launcherPids: number[] = [];

type Json = Record<string, unknown>;

function parseJson(output: string): Json {
  return JSON.parse(output) as Json;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpCode(port: number, pathname = "/"): Promise<string> {
  return new Promise((resolve) => {
    const request = http.get(
      { host: "127.0.0.1", port, path: pathname, timeout: 1000 },
      (response) => {
        response.resume();
        resolve(String(response.statusCode ?? "000"));
      },
    );

    request.on("error", () => resolve("000"));
    request.on("timeout", () => {
      request.destroy();
      resolve("000");
    });
  });
}

function httpBody(port: number, pathname: string): Promise<string | null> {
  return new Promise((resolve) => {
    const request = http.get(
      { host: "127.0.0.1", port, path: pathname, timeout: 1000 },
      (response) => {
        const chunks: Buffer[] = [];

        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      },
    );

    request.on("error", () => resolve(null));
    request.on("timeout", () => {
      request.destroy();
      resolve(null);
    });
  });
}

async function waitFor(
  check: () => Promise<boolean> | boolean,
  timeoutMs: number,
  label: string,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (await check()) {
      return;
    }

    await sleep(250);
  }

  throw new Error(`timed out waiting for ${label}`);
}

function killPid(pid: number): void {
  spawnSync("taskkill", ["/F", "/PID", String(pid)], { stdio: "ignore" });
}

function forceFreePort(port: number): void {
  const netstat = spawnSync("netstat", ["-ano"], { encoding: "utf8" });

  for (const line of (netstat.stdout ?? "").split(/\r?\n/)) {
    if (!line.includes(`:${port} `) || !line.includes("LISTENING")) {
      continue;
    }

    const pid = Number(line.trim().split(/\s+/).pop());

    if (Number.isInteger(pid) && pid > 0) {
      killPid(pid);
    }
  }
}

function waitForExit(child: ReturnType<typeof spawn>, timeoutMs: number): Promise<number | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("the second launcher did not exit in time"));
    }, timeoutMs);

    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}

beforeAll(() => {
  buildDir = mkdtempSync(join(tmpdir(), "wg-native-build-"));
  build = compileNativeBinaries({ outDir: buildDir });
}, 120_000);

afterEach(() => {
  while (launcherPids.length > 0) {
    const pid = launcherPids.pop();

    if (pid !== undefined) {
      killPid(pid);
    }
  }
});

afterAll(() => {
  for (const pid of launcherPids) {
    killPid(pid);
  }

  if (buildDir.length > 0) {
    rmSync(buildDir, { recursive: true, force: true });
  }

  if (workDir.length > 0) {
    rmSync(workDir, { recursive: true, force: true });
  }
});

describe("native sources and strict C# 5 compilation", () => {
  it("keeps both sources on disk", () => {
    expect(existsSync(WONDER_SOURCE)).toBe(true);
    expect(existsSync(HELPER_SOURCE)).toBe(true);
  });

  it("compiles with /nologo /warnaserror /langversion:5 and zero output", () => {
    const strictDir = mkdtempSync(join(tmpdir(), "wg-native-strict-"));

    try {
      const targets: [string, string][] = [
        [WONDER_SOURCE, "winexe"],
        [HELPER_SOURCE, "exe"],
      ];

      for (const [source, target] of targets) {
        const output = join(strictDir, `${basename(source, ".cs")}.exe`);
        const result = spawnSync(
          CSC_PATH,
          [
            "/nologo",
            "/warnaserror",
            "/langversion:5",
            `/target:${target}`,
            `/out:${output}`,
            source,
          ],
          { encoding: "utf8", timeout: 60_000 },
        );

        expect(result.status, `${source}: ${result.stderr}`).toBe(0);
        expect(result.stdout, source).toBe("");
        expect(result.stderr, source).toBe("");
        expect(existsSync(output), output).toBe(true);
      }
    } finally {
      rmSync(strictDir, { recursive: true, force: true });
    }
  }, 60_000);

  it("builds both binaries through the bridge with SHA-256 digests", () => {
    expect(existsSync(build.wonderGuardPath)).toBe(true);
    expect(existsSync(build.helperPath)).toBe(true);
    expect(build.sha256.wonderGuard).toMatch(/^[0-9a-f]{64}$/);
    expect(build.sha256.helper).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("wg-helper streams", () => {
  it("reports alternate data streams and a Mark-of-the-Web zone", () => {
    workDir = mkdtempSync(join(tmpdir(), "wg-native-work-"));
    const file = join(workDir, "payload.zip");
    const zone =
      "[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=https://example.invalid/payload.zip\r\n";

    writeFileSync(file, "PK\u0003\u0004", "utf8");
    writeFileSync(`${file}:Zone.Identifier`, zone, "utf8");

    const result = runNativeHelper(["streams", file], { helperPath: build.helperPath });

    expect(result.exitCode, result.stderr).toBe(0);

    const data = parseJson(result.stdout);
    const motw = data.motw as Json;
    const streams = data.streams as Json[];

    expect(data.ok).toBe(true);
    expect(data.path).toBe(file);
    expect(motw.present).toBe(true);
    expect(motw.zoneId).toBe(3);
    expect(motw.hostUrl).toBe("https://example.invalid/payload.zip");
    expect(streams.some((stream) => String(stream.name).includes("Zone.Identifier"))).toBe(true);

    const typed = inspectFileStreams(file, { helperPath: build.helperPath });

    expect(typed.motw.present).toBe(true);
    expect(typed.streams.length).toBeGreaterThan(0);
  });

  it("reports no Mark-of-the-Web on a plain file", () => {
    const file = join(workDir, "plain.txt");

    writeFileSync(file, "hello", "utf8");

    const report = inspectFileStreams(file, { helperPath: build.helperPath });

    expect(report.motw.present).toBe(false);
  });
});

describe("wg-helper verify-trust", () => {
  it("trusts the signed Windows notepad and exits 0", () => {
    const notepad = "C:\\Windows\\System32\\notepad.exe";
    const result = runNativeHelper(["verify-trust", notepad], { helperPath: build.helperPath });
    const data = parseJson(result.stdout);

    expect(result.exitCode, result.stderr).toBe(0);
    expect(data.status).toBe("trusted");
    expect(data.win32Status).toBe(0);
    expect(verifyFileTrust(notepad, { helperPath: build.helperPath }).status).toBe("trusted");
  }, 30_000);

  it("reports a freshly built unsigned binary and exits 1", () => {
    workDir = mkdtempSync(join(tmpdir(), "wg-native-work-"));
    const unsigned = join(workDir, "unsigned-copy.exe");

    copyFileSync(build.helperPath, unsigned);

    const result = runNativeHelper(["verify-trust", unsigned], { helperPath: build.helperPath });
    const data = parseJson(result.stdout);

    expect(result.exitCode, result.stderr).toBe(1);
    expect(data.status).toBe("unsigned");
    expect(verifyFileTrust(unsigned, { helperPath: build.helperPath }).status).toBe("unsigned");
  }, 30_000);
});

describe("wg-helper sockets", () => {
  it("lists active listeners with numeric ports and process ids", () => {
    const result = runNativeHelper(["sockets"], { helperPath: build.helperPath });

    expect(result.exitCode, result.stderr).toBe(0);

    const data = parseJson(result.stdout);
    const listeners = data.listeners as Json[];

    expect(data.ok).toBe(true);
    expect(Array.isArray(listeners)).toBe(true);
    expect(listeners.length).toBeGreaterThan(0);

    for (const listener of listeners) {
      expect(listener.protocol === "tcp" || listener.protocol === "udp").toBe(true);
      expect(typeof listener.localPort).toBe("number");
      expect(typeof listener.pid).toBe("number");
      expect(typeof listener.processName).toBe("string");
    }

    expect(listLocalSockets({ helperPath: build.helperPath }).listeners.length).toBeGreaterThan(0);
  }, 30_000);
});

describe("wg-helper clipboard", () => {
  it("returns a safe JSON answer without hanging or reading an excluded source", () => {
    const result = runNativeHelper(["clipboard-once"], {
      helperPath: build.helperPath,
      timeoutMs: 20_000,
    });

    expect(result.exitCode, result.stderr).toBe(0);

    const data = parseJson(result.stdout);

    expect(data.ok).toBe(true);
    expect(typeof data.skipped).toBe("boolean");

    if (data.skipped === false) {
      expect(typeof data.text).toBe("string");
      expect(typeof data.sequenceNumber).toBe("number");
    }
  }, 30_000);
});

describe("WonderGuard.exe lifecycle", () => {
  it("serves a nonce health check, records only a token hash, single-instances and kills its child", async () => {
    expect(existsSync(NEXT_BIN)).toBe(true);
    expect(existsSync(join(PROJECT_ROOT, ".next", "BUILD_ID"))).toBe(true);
    expect(await httpCode(LAUNCH_PORT)).toBe("000");

    const home = mkdtempSync(join(tmpdir(), "wg-native-home-"));
    const env = { ...process.env, WONDERGUARD_HOME: home };

    const launcher = spawn(
      build.wonderGuardPath,
      ["--port", String(LAUNCH_PORT), "--no-open", "--app-dir", PROJECT_ROOT],
      { env, stdio: "ignore", windowsHide: true },
    );

    if (launcher.pid !== undefined) {
      launcherPids.push(launcher.pid);
    }

    try {
      await waitFor(
        async () => (await httpCode(LAUNCH_PORT, `/api/health?nonce=${HEALTH_NONCE}`)) === "200",
        40_000,
        "the launcher health check",
      );

      expect(await httpBody(LAUNCH_PORT, `/api/health?nonce=${HEALTH_NONCE}`)).toBe(
        JSON.stringify({ ok: true, nonce: HEALTH_NONCE }),
      );

      await waitFor(
        () => existsSync(join(home, "runtime-state.json")),
        10_000,
        "runtime-state.json",
      );

      const raw = readFileSync(join(home, "runtime-state.json"), "utf8");
      const state = JSON.parse(raw) as Json;

      expect(state.schemaVersion).toBe("1.0.0");
      expect(state.port).toBe(LAUNCH_PORT);
      expect(typeof state.pid).toBe("number");
      expect(String(state.sessionTokenHash)).toMatch(/^[0-9a-f]{64}$/);
      expect(raw).not.toContain("WONDERGUARD_SESSION_TOKEN");
      expect(typeof state.startedAt).toBe("string");
      expect(typeof state.heartbeatAt).toBe("string");
      expect(state.moduleStates).toBeTypeOf("object");

      const second = spawn(
        build.wonderGuardPath,
        ["--port", String(LAUNCH_PORT), "--no-open", "--app-dir", PROJECT_ROOT],
        { env, stdio: "ignore", windowsHide: true },
      );

      if (second.pid !== undefined) {
        launcherPids.push(second.pid);
      }

      await expect(waitForExit(second, 15_000)).resolves.toBe(0);

      // The second process exited through the mutex. The first server is still
      // the only one, and it still enforces the launch-token guard: the health
      // route answers, a page without the cookie does not.
      expect(await httpCode(LAUNCH_PORT, `/api/health?nonce=${HEALTH_NONCE}`)).toBe("200");
      expect(await httpCode(LAUNCH_PORT)).toBe("403");

      const launcherPid = launcher.pid;

      if (launcherPid !== undefined) {
        killPid(launcherPid);
      }

      await waitFor(
        async () => (await httpCode(LAUNCH_PORT)) === "000",
        25_000,
        "the Job Object to take the server down",
      );
    } finally {
      for (const pid of launcherPids.splice(0)) {
        killPid(pid);
      }

      if ((await httpCode(LAUNCH_PORT)) !== "000") {
        forceFreePort(LAUNCH_PORT);
      }

      rmSync(home, { recursive: true, force: true });
    }
  }, 120_000);
});
