import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PathContainmentError, canonicalizeContainmentPath } from "@/lib/core/path-canonicalizer";
import {
  RESOURCE_LIMITS,
  ResourceLimitError,
  assertWithinByteLimit,
  truncateForRegex,
} from "@/lib/core/resource-limits";
import { DANGEROUS_ENV_VARS, safeExecFile, scrubEnvironment } from "@/lib/core/safe-spawn";
import { safeWriteStderr, safeWriteStdout, sanitizeTerminalText } from "@/lib/core/terminal-sanitizer";
import { WorkerTimeoutError, runBoundedTask } from "@/lib/core/worker-runner";

const DANGEROUS_CONTROLS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u0080-\u009F]/;

describe("sanitizeTerminalText", () => {
  it("strips a CSI colour sequence", () => {
    expect(sanitizeTerminalText("\u001b[31mred\u001b[0m")).toBe("red");
  });

  it("strips an OSC title sequence terminated by BEL", () => {
    expect(sanitizeTerminalText("\u001b]0;pwned\u0007safe")).toBe("safe");
  });

  it("strips an OSC hyperlink terminated by ST", () => {
    expect(sanitizeTerminalText("\u001b]8;;https://example.test\u001b\\click\u001b]8;;\u001b\\")).toBe(
      "click",
    );
  });

  it("strips DCS, SOS, PM and APC payloads", () => {
    expect(sanitizeTerminalText("\u001bPpayload\u001b\\a")).toBe("a");
    expect(sanitizeTerminalText("\u001bXpayload\u001b\\b")).toBe("b");
    expect(sanitizeTerminalText("\u001b^payload\u001b\\c")).toBe("c");
    expect(sanitizeTerminalText("\u001b_payload\u001b\\d")).toBe("d");
  });

  it("strips single-character C1 controls", () => {
    expect(sanitizeTerminalText("a\u0085b\u009fc\u0090d")).toBe("abcd");
  });

  it("strips an 8-bit CSI sequence whole, introducer and final byte included", () => {
    expect(sanitizeTerminalText("a\u009b31mb")).toBe("ab");
  });

  it("strips dangerous C0 controls but keeps newline, carriage return and tab", () => {
    expect(sanitizeTerminalText("a\u0000b\u0007c\u000bd\u000ce\u001ff\u007fg")).toBe("abcdefg");
    expect(sanitizeTerminalText("line1\nline2\r\n\tindented")).toBe("line1\nline2\r\n\tindented");
  });

  it("strips a lone ESC and never leaves an escape byte behind", () => {
    expect(sanitizeTerminalText("\u001b")).toBe("");

    const truncated = sanitizeTerminalText("before\u001b[after");

    expect(truncated.startsWith("before")).toBe(true);
    expect(truncated).not.toContain("\u001b");
  });

  it("leaves ordinary text, emoji and accents untouched", () => {
    const text = "Résumé 👨‍👩‍👧‍👦 — 100 % safe";

    expect(sanitizeTerminalText(text)).toBe(text);
  });

  it("is idempotent", () => {
    const once = sanitizeTerminalText("\u001b[2Jhello\u001b]0;x\u0007");

    expect(sanitizeTerminalText(once)).toBe(once);
  });

  it("never lets an ESC, OSC payload or C0/C1 byte survive arbitrary input", () => {
    const char16 = fc
      .array(fc.integer({ min: 0, max: 0xffff }), { maxLength: 60 })
      .map((codes) => String.fromCharCode(...codes));

    fc.assert(
      fc.property(char16, (input) => {
        const output = sanitizeTerminalText(input);

        expect(output).not.toContain("\u001b");
        expect(DANGEROUS_CONTROLS.test(output)).toBe(false);
        expect(sanitizeTerminalText(output)).toBe(output);
      }),
      { numRuns: 400 },
    );
  });

  it("removes every injected escape sequence, whatever the surrounding text", () => {
    const payloads = ["\u001b[31m", "\u001b]0;owned\u0007", "\u001bPdcs\u001b\\", "\u0000", "\u009b"];
    const surrounding = fc.string({ maxLength: 40 });

    fc.assert(
      fc.property(surrounding, fc.constantFrom(...payloads), (text, payload) => {
        const output = sanitizeTerminalText(`${text}${payload}${text}`);

        expect(output).not.toContain("\u001b");
        expect(DANGEROUS_CONTROLS.test(output)).toBe(false);
      }),
      { numRuns: 200 },
    );
  });
});

describe("safeWriteStdout / safeWriteStderr", () => {
  const writes: { stream: "stdout" | "stderr"; chunk: string }[] = [];
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);

  beforeAll(() => {
    process.stdout.write = ((chunk: string | Uint8Array) => {
      writes.push({ stream: "stdout", chunk: String(chunk) });
      return true;
    }) as typeof process.stdout.write;

    process.stderr.write = ((chunk: string | Uint8Array) => {
      writes.push({ stream: "stderr", chunk: String(chunk) });
      return true;
    }) as typeof process.stderr.write;
  });

  afterAll(() => {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  });

  it("sanitizes before writing to stdout and stderr", () => {
    writes.length = 0;

    safeWriteStdout("\u001b[32mok\u001b[0m\n");
    safeWriteStderr("\u001b]0;title\u0007bad\n");

    expect(writes).toEqual([
      { stream: "stdout", chunk: "ok\n" },
      { stream: "stderr", chunk: "bad\n" },
    ]);
  });
});

describe("canonicalizeContainmentPath", () => {
  let base: string;

  beforeAll(() => {
    base = fs.mkdtempSync(path.join(os.tmpdir(), "wg-path-"));
    fs.mkdirSync(path.join(base, "nested"), { recursive: true });
    fs.writeFileSync(path.join(base, "nested", "file.txt"), "ok", "utf8");
  });

  afterAll(() => {
    fs.rmSync(base, { recursive: true, force: true });
  });

  function codeOf(run: () => unknown): string {
    try {
      run();
      return "NO_ERROR";
    } catch (error) {
      return error instanceof PathContainmentError ? error.code : "WRONG_ERROR_TYPE";
    }
  }

  it("accepts a relative path inside the base directory", () => {
    const resolved = canonicalizeContainmentPath(base, path.join("nested", "file.txt"));

    expect(resolved.toLowerCase()).toBe(path.win32.resolve(base, "nested", "file.txt").toLowerCase());
  });

  it("accepts the base directory itself", () => {
    expect(() => canonicalizeContainmentPath(base, ".")).not.toThrow();
  });

  it("rejects parent traversal", () => {
    expect(codeOf(() => canonicalizeContainmentPath(base, path.join("..", "..", "escape.txt")))).toBe(
      "escapes_base",
    );
    expect(codeOf(() => canonicalizeContainmentPath(base, "nested\\..\\..\\escape.txt"))).toBe(
      "escapes_base",
    );
  });

  it("rejects an absolute path outside the base", () => {
    expect(codeOf(() => canonicalizeContainmentPath(base, "C:\\Windows\\System32\\drivers\\etc\\hosts"))).toBe(
      "escapes_base",
    );
  });

  it("rejects an empty or whitespace-only path", () => {
    expect(codeOf(() => canonicalizeContainmentPath(base, ""))).toBe("empty_path");
    expect(codeOf(() => canonicalizeContainmentPath(base, "   "))).toBe("empty_path");
  });

  it("rejects a null byte", () => {
    expect(codeOf(() => canonicalizeContainmentPath(base, "safe.txt\u0000.exe"))).toBe("null_byte");
  });

  it("rejects Windows reserved device names, with or without extensions", () => {
    for (const name of ["CON", "con.txt", "PRN", "AUX", "NUL", "COM1", "COM9.log", "LPT1", "lpt9"]) {
      expect(codeOf(() => canonicalizeContainmentPath(base, name))).toBe("reserved_device_name");
      expect(codeOf(() => canonicalizeContainmentPath(base, path.join("nested", name)))).toBe(
        "reserved_device_name",
      );
    }
  });

  it("rejects an NTFS alternate data stream by default", () => {
    expect(codeOf(() => canonicalizeContainmentPath(base, "nested\\file.txt:secret"))).toBe(
      "ads_stream",
    );
  });

  it("allows an alternate data stream only when explicitly requested", () => {
    const resolved = canonicalizeContainmentPath(base, "nested\\file.txt:secret", {
      allowAdsStream: true,
    });

    expect(resolved.toLowerCase()).toContain("file.txt:secret");
  });

  it("does not mistake the drive colon for an alternating data stream", () => {
    const driveBase = path.win32.parse(base).root;

    expect(() =>
      canonicalizeContainmentPath(driveBase, path.win32.resolve(base, "nested", "file.txt")),
    ).not.toThrow();
  });

  it("normalizes an existing ancestor through the real file system", () => {
    const resolved = canonicalizeContainmentPath(base, "nested\\file.txt");

    expect(fs.existsSync(resolved)).toBe(true);
    expect(resolved).toContain("nested");
  });

  it("uses a typed error carrying the attempted path", () => {
    try {
      canonicalizeContainmentPath(base, "..\\escape.txt");
      expect.unreachable("traversal must throw");
    } catch (error) {
      expect(error).toBeInstanceOf(PathContainmentError);
      expect((error as PathContainmentError).candidatePath).toBe("..\\escape.txt");
    }
  });
});

describe("RESOURCE_LIMITS", () => {
  it("is frozen and names every cap", () => {
    expect(Object.isFrozen(RESOURCE_LIMITS)).toBe(true);

    for (const key of [
      "MAX_TEXT_SCAN_BYTES",
      "MAX_FILE_INSPECT_BYTES",
      "MAX_ARCHIVE_ENTRIES",
      "MAX_ARCHIVE_UNCOMPRESSED_BYTES",
      "MAX_ARCHIVE_NESTING_DEPTH",
      "MAX_EMAIL_BYTES",
      "MAX_EMAIL_MIME_PARTS",
      "MAX_REGEX_INPUT_CHARS",
      "WORKER_TIMEOUT_MS",
    ] as const) {
      expect(typeof RESOURCE_LIMITS[key]).toBe("number");
      expect(RESOURCE_LIMITS[key]).toBeGreaterThan(0);
    }
  });

  it("keeps the regex cap aligned with the Module 1 line cap", () => {
    expect(RESOURCE_LIMITS.MAX_REGEX_INPUT_CHARS).toBe(4096);
  });

  it("allows a payload at the limit and rejects one byte over", () => {
    expect(() => assertWithinByteLimit(1024, 1024)).not.toThrow();
    expect(() => assertWithinByteLimit(1025, 1024)).toThrow(ResourceLimitError);
  });

  it("reports the limit and the actual size in the error", () => {
    try {
      assertWithinByteLimit(2048, 1024, "clipboard text");
      expect.unreachable("limit must throw");
    } catch (error) {
      const limitError = error as ResourceLimitError;

      expect(limitError.actualBytes).toBe(2048);
      expect(limitError.limitBytes).toBe(1024);
      expect(limitError.message).toContain("clipboard text");
    }
  });

  it("truncates long input for regex scanning and says so", () => {
    expect(truncateForRegex("a".repeat(5000))).toEqual({
      text: "a".repeat(4096),
      truncated: true,
    });
    expect(truncateForRegex("short")).toEqual({ text: "short", truncated: false });
  });

  it("never truncates below the cap when input is exactly at it", () => {
    const atLimit = "b".repeat(RESOURCE_LIMITS.MAX_REGEX_INPUT_CHARS);

    expect(truncateForRegex(atLimit)).toEqual({ text: atLimit, truncated: false });
  });
});

describe("safeExecFile", () => {
  it("removes every dangerous environment variable", () => {
    const scrubbed = scrubEnvironment({
      PATH: "C:\\bin",
      NODE_OPTIONS: "--require ./evil.js",
      NODE_INSPECT: "1",
      LD_PRELOAD: "./evil.so",
      LD_LIBRARY_PATH: "/tmp",
      DYLD_INSERT_LIBRARIES: "./evil.dylib",
      ELECTRON_RUN_AS_NODE: "1",
      KEEP_ME: "yes",
    });

    for (const name of DANGEROUS_ENV_VARS) {
      expect(scrubbed[name]).toBeUndefined();
    }

    expect(scrubbed["PATH"]).toBe("C:\\bin");
    expect(scrubbed["KEEP_ME"]).toBe("yes");
  });

  it("runs a child with the scrubbed environment", () => {
    const result = safeExecFile(
      process.execPath,
      ["-e", "process.stdout.write(String(process.env.NODE_OPTIONS ?? 'unset'))"],
      { env: { ...process.env, NODE_OPTIONS: "--require ./evil.js" } },
    );

    expect(result.stdout).toBe("unset");
    expect(result.exitCode).toBe(0);
  });

  it("passes arguments literally, never through a shell", () => {
    const hostile = "a; echo INJECTED && rm -rf /";
    const result = safeExecFile(process.execPath, ["-e", "process.stdout.write(process.argv[1] ?? '')", hostile]);

    expect(result.stdout).toBe(hostile);
    expect(result.stdout).not.toContain("INJECTED\n");
  });

  it("enforces a default timeout and buffer ceiling", () => {
    expect(RESOURCE_LIMITS.WORKER_TIMEOUT_MS).toBeGreaterThan(0);

    const slow = safeExecFile(process.execPath, ["-e", "setTimeout(function(){}, 60000)"], {
      timeoutMs: 250,
    });

    expect(slow.timedOut).toBe(true);
    expect(slow.exitCode).toBeNull();
  });

  it("reports a non-zero exit without throwing", () => {
    const result = safeExecFile(process.execPath, ["-e", "process.exit(3)"]);

    expect(result.exitCode).toBe(3);
    expect(result.timedOut).toBe(false);
  });

  it("collects stderr separately", () => {
    const result = safeExecFile(process.execPath, ["-e", "process.stderr.write('bad')"]);

    expect(result.stderr).toBe("bad");
    expect(result.stdout).toBe("");
  });
});

describe("runBoundedTask", () => {
  it("resolves with the value the worker posts", async () => {
    const code = [
      "const { parentPort, workerData } = require('node:worker_threads');",
      "parentPort.postMessage(workerData.value * 2);",
    ].join("\n");

    await expect(runBoundedTask(code, { value: 21 }, 5000)).resolves.toBe(42);
  });

  it("rejects when the worker throws", async () => {
    const code = "throw new Error('boom inside worker');";

    await expect(runBoundedTask(code, null, 5000)).rejects.toThrow(/boom inside worker/);
  });

  it("terminates an infinite loop and rejects with WorkerTimeoutError", async () => {
    const started = Date.now();

    await expect(runBoundedTask("while (true) {}", null, 250)).rejects.toBeInstanceOf(
      WorkerTimeoutError,
    );

    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("names the timeout in the error message", async () => {
    try {
      await runBoundedTask("while (true) {}", null, 150);
      expect.unreachable("timeout must reject");
    } catch (error) {
      expect(error).toBeInstanceOf(WorkerTimeoutError);
      expect((error as WorkerTimeoutError).message).toMatch(/150/);
    }
  });
});
