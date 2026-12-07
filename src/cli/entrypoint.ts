/**
 * True only when this module is the file the terminal was asked to run.
 *
 * Both CLIs are imported by tests and by each other (`wonderguard slop ...`
 * reuses Module 1's runner), so neither may start work at import time.
 */

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function isDirectExecution(
  moduleUrl: string,
  entryPath: string | undefined = process.argv[1],
): boolean {
  if (typeof entryPath !== "string" || entryPath.length === 0) {
    return false;
  }

  try {
    return pathToFileURL(resolve(entryPath)).href === moduleUrl;
  } catch {
    return false;
  }
}
