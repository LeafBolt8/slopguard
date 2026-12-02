import type { ChildProcess, spawn } from "node:child_process";
import { EventEmitter } from "node:events";

import { describe, expect, it } from "vitest";

import { DEFAULT_UI_PORT, MAX_TCP_PORT, UI_HOST } from "@/lib/constants/ui";
import {
  buildNextStartArgs,
  buildUiUrl,
  resolveUiPort,
  startUiServer,
  waitForUiServer,
} from "@/lib/ui/ui-server";

describe("resolveUiPort", () => {
  it("defaults to 3005 when no port is given", () => {
    expect(resolveUiPort(undefined)).toEqual({ ok: true, port: DEFAULT_UI_PORT });
    expect(DEFAULT_UI_PORT).toBe(3005);
  });

  it("accepts the valid TCP range", () => {
    expect(resolveUiPort("3005")).toEqual({ ok: true, port: 3005 });
    expect(resolveUiPort("1")).toEqual({ ok: true, port: 1 });
    expect(resolveUiPort(String(MAX_TCP_PORT))).toEqual({ ok: true, port: MAX_TCP_PORT });
    expect(resolveUiPort(" 3005 ")).toEqual({ ok: true, port: 3005 });
  });

  it("rejects zero, negatives, overflow, fractions and non-numeric input", () => {
    for (const invalid of ["0", "-1", "65536", "3.5", "abc", "", "1e3", "0x10", "  ", "+80"]) {
      const result = resolveUiPort(invalid);

      expect(result.ok, invalid).toBe(false);

      if (!result.ok) {
        expect(result.reason.length, invalid).toBeGreaterThan(0);
        expect(result.reason).toContain("--port");
      }
    }
  });
});

describe("buildNextStartArgs", () => {
  it("binds the loopback host on the requested port", () => {
    const args = buildNextStartArgs(3005);

    expect(args).toContain("start");
    expect(args[args.indexOf("-H") + 1]).toBe(UI_HOST);
    expect(args[args.indexOf("-p") + 1]).toBe("3005");
    expect(args.join(" ")).not.toContain("0.0.0.0");
  });

  it("never emits a wildcard bind for any port", () => {
    for (const port of [1, 3005, MAX_TCP_PORT]) {
      const joined = buildNextStartArgs(port).join(" ");

      expect(joined).not.toContain("0.0.0.0");
      expect(joined).not.toContain("--hostname 127.0.0.1\n");
      expect(joined).toContain(`-H ${UI_HOST}`);
    }
  });

  it("builds the URL the CLI prints", () => {
    expect(buildUiUrl(3005)).toBe("http://127.0.0.1:3005");
    expect(buildUiUrl(3005)).toBe(`http://${UI_HOST}:3005`);
  });
});

describe("startUiServer", () => {
  it("spawns the local Next binary on loopback with shell disabled", () => {
    const calls: { command: string; args: readonly string[]; options: { shell?: boolean } }[] = [];

    const fakeSpawn = ((
      command: string,
      args: readonly string[],
      options: { shell?: boolean },
    ) => {
      calls.push({ command, args, options });
      return new EventEmitter() as unknown as ChildProcess;
    }) as unknown as typeof spawn;

    const handle = startUiServer({ port: 3005, cwd: process.cwd(), spawnImpl: fakeSpawn });

    expect(handle.url).toBe("http://127.0.0.1:3005");
    expect(calls).toHaveLength(1);

    const [call] = calls;

    expect(call?.options.shell).toBe(false);
    expect(call?.args).toContain("start");
    expect(call?.args[call.args.indexOf("-H") + 1]).toBe(UI_HOST);
    expect(call?.args[call.args.indexOf("-p") + 1]).toBe("3005");
    expect(call?.args.join(" ")).not.toContain("0.0.0.0");
  });
});

describe("waitForUiServer", () => {
  it("resolves with the child exit code", async () => {
    const child = new EventEmitter() as unknown as ChildProcess;
    const exit = waitForUiServer(child);

    child.emit("exit", 0, null);

    await expect(exit).resolves.toBe(0);
  });

  it("maps a spawn error to exit code 2", async () => {
    const child = new EventEmitter() as unknown as ChildProcess;
    const exit = waitForUiServer(child);

    child.emit("error", new Error("spawn failed"));

    await expect(exit).resolves.toBe(2);
  });
});
