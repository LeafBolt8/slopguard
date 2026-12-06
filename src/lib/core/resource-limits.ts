/**
 * Named caps for every parser.
 *
 * Zero magic numbers: a module that reads a file, an archive, an email or a
 * copied string takes its ceiling from here. The regex cap matches Module 1's
 * `MAX_SCAN_LINE_LENGTH`, so a rule cannot be fed a line longer than the one the
 * existing scanners were designed for.
 */

export class ResourceLimitError extends Error {
  readonly actualBytes: number;
  readonly limitBytes: number;

  constructor(subject: string, actualBytes: number, limitBytes: number) {
    super(`${subject} is ${actualBytes} bytes, which is over the ${limitBytes}-byte limit.`);
    this.name = "ResourceLimitError";
    this.actualBytes = actualBytes;
    this.limitBytes = limitBytes;
  }
}

export const RESOURCE_LIMITS = Object.freeze({
  /** Text copied into `clip`, or a single file read into memory for scanning. */
  MAX_TEXT_SCAN_BYTES: 4 * 1024 * 1024,
  /** One file inspected by `drop`; a package tarball ceiling follows this. */
  MAX_FILE_INSPECT_BYTES: 64 * 1024 * 1024,
  MAX_ARCHIVE_ENTRIES: 10_000,
  MAX_ARCHIVE_UNCOMPRESSED_BYTES: 512 * 1024 * 1024,
  MAX_ARCHIVE_NESTING_DEPTH: 4,
  MAX_EMAIL_BYTES: 64 * 1024 * 1024,
  MAX_EMAIL_MIME_PARTS: 500,
  /** Longest string any regex rule may see; mirrors `MAX_SCAN_LINE_LENGTH`. */
  MAX_REGEX_INPUT_CHARS: 4096,
  /** Hard ceiling for one `worker_thread` task. */
  WORKER_TIMEOUT_MS: 5_000,
} as const);

export type ResourceLimitName = keyof typeof RESOURCE_LIMITS;

/** Throw when a measured size is over its cap. At the cap is allowed. */
export function assertWithinByteLimit(
  byteLength: number,
  limitBytes: number,
  subject: string = "input",
): void {
  if (byteLength > limitBytes) {
    throw new ResourceLimitError(subject, byteLength, limitBytes);
  }
}

export interface TruncatedText {
  readonly text: string;
  readonly truncated: boolean;
}

/** Cap a string at the regex ceiling and report whether anything was cut. */
export function truncateForRegex(
  input: string,
  limit: number = RESOURCE_LIMITS.MAX_REGEX_INPUT_CHARS,
): TruncatedText {
  if (input.length <= limit) {
    return { text: input, truncated: false };
  }

  return { text: input.slice(0, limit), truncated: true };
}

/** UTF-8 byte length, so a caller does not need to import `Buffer` for a cap. */
export function utf8ByteLength(input: string): number {
  return Buffer.byteLength(input, "utf8");
}
