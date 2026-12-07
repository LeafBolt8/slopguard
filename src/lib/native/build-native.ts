#!/usr/bin/env node
/**
 * Compile the two C# 5 native programs with the in-box Windows compiler.
 *
 * Exits 0 on success, 3 on failure. The compiler runs with `/warnaserror` and
 * `/langversion:5`, so a C# 6 construct fails this build rather than review.
 */

import { compileNativeBinaries } from "@/lib/native/native-bridge";
import { safeWriteStderr, safeWriteStdout } from "@/lib/core/terminal-sanitizer";

try {
  const build = compileNativeBinaries();

  safeWriteStdout(`WonderGuard.exe  ${build.wonderGuardPath}\n`);
  safeWriteStdout(`wg-helper.exe    ${build.helperPath}\n`);
  safeWriteStdout(`sha256 ${build.sha256.wonderGuard}  WonderGuard.exe\n`);
  safeWriteStdout(`sha256 ${build.sha256.helper}  wg-helper.exe\n`);
  process.exitCode = 0;
} catch (error) {
  safeWriteStderr(
    `native build failed: ${error instanceof Error ? error.message : "unexpected failure"}\n`,
  );
  process.exitCode = 3;
}
