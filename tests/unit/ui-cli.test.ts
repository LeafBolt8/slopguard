import type { ChildProcess, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { describe, expect, it } from "vitest";

import { DEFAULT_UI_PORT, MAX_TCP_PORT, UI_HOST } from "@/lib/constants/ui";
import {
  buildNextStartArgs,
  buildUiUrl,
  findPackageRoot,
  NEXT_BIN_PATH,
  PACKAGE_ROOT,
  resolveUiPort,
  startUiServer,
  waitForUiServer,
} from "@/lib/ui/ui-server";

describe("next binary resolution", () => {
  it("resolves the repository root, not the src directory", () => {
    expect(existsSync(join(PACKAGE_ROOT, "package.json"))).toBe(true);
    expect(existsSync(join(PACKAGE_ROOT, "src"))).toBe(true);
    expect(existsSync(join(PACKAGE_ROOT, "src", "package.json"))).toBe(false);
  });

  it("points at <repoRoot>/node_modules/next/dist/bin/next", () => {
    expect(PACKAGE_ROOT).not.toMatch(new RegExp(`${sep}src$`));
    expect(NEXT_BIN_PATH).toBe(join(PACKAGE_ROOT, "node_modules", "next", "dist", "bin", "next"));
    expect(relative(PACKAGE_ROOT, NEXT_BIN_PATH).split(sep).join("/")).toBe(
      "node_modules/next/dist/bin/next",
    );
    expect(existsSync(NEXT_BIN_PATH)).toBe(true);
  });

  it("never assumes node_modules lives inside src", () => {
    expect(NEXT_BIN_PATH).not.toBe(join(PACKAGE_ROOT, "src", "node_modules", "next", "dist", "bin", "next"));
    expect(NEXT_BIN_PATH).not.toContain(`${sep}src${sep}node_modules${sep}`);
  });

  it("walks up from a nested module directory", () => {
    expect(findPackageRoot(join(PACKAGE_ROOT, "src", "lib", "ui"))).toBe(PACKAGE_ROOT);
  });
});

describe("resolveUiPort", () => {
  it("defaults to 3007 when no port is given", () => {
    expect(resolveUiPort(undefined)).toEqual({ ok: true, port: DEFAULT_UI_PORT });
    expect(DEFAULT_UI_PORT).toBe(3007);
  });

  it("accepts the valid TCP range", () => {
    expect(resolveUiPort("3007")).toEqual({ ok: true, port: 3007 });
    expect(resolveUiPort("1")).toEqual({ ok: true, port: 1 });
    expect(resolveUiPort(String(MAX_TCP_PORT))).toEqual({ ok: true, port: MAX_TCP_PORT });
    expect(resolveUiPort(" 3007 ")).toEqual({ ok: true, port: 3007 });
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
    const args = buildNextStartArgs(3007);

    expect(args).toContain("start");
    expect(args[args.indexOf("-H") + 1]).toBe(UI_HOST);
    expect(args[args.indexOf("-p") + 1]).toBe("3007");
    expect(args.join(" ")).not.toContain("0.0.0.0");
  });

  it("never emits a wildcard bind for any port", () => {
    for (const port of [1, 3007, MAX_TCP_PORT]) {
      const joined = buildNextStartArgs(port).join(" ");

      expect(joined).not.toContain("0.0.0.0");
      expect(joined).not.toContain("--hostname 127.0.0.1\n");
      expect(joined).toContain(`-H ${UI_HOST}`);
    }
  });

  it("builds the URL the CLI prints", () => {
    expect(buildUiUrl(3007)).toBe("http://127.0.0.1:3007");
    expect(buildUiUrl(3007)).toBe(`http://${UI_HOST}:3007`);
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

    const handle = startUiServer({ port: 3007, cwd: process.cwd(), spawnImpl: fakeSpawn });

    expect(handle.url).toBe("http://127.0.0.1:3007");
    expect(calls).toHaveLength(1);

    const [call] = calls;

    expect(call?.options.shell).toBe(false);
    expect(call?.args[0]).toBe(NEXT_BIN_PATH);
    expect(call?.args).toContain("start");
    expect(call?.args[call.args.indexOf("-H") + 1]).toBe(UI_HOST);
    expect(call?.args[call.args.indexOf("-p") + 1]).toBe("3007");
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
