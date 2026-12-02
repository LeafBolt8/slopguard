/**
 * Secret redaction.
 *
 * The only function allowed to render secret material for any output surface:
 * stdout, stderr, `.slopguard/audit.json`, benchmark reports and test snapshots.
 */

const FULL_MASK = "********";
const MAX_RAW_LENGTH = 8;
const PREVIEW_HEAD = 4;
const PREVIEW_TAIL = 4;
const ELLIPSIS = "...";

/**
 * Redact a raw secret value for safe display.
 *
 * - length <= 8  -> "********"
 * - length > 8   -> first four characters, "...", last four characters
 */
export function redactSecret(raw: string): string {
  if (raw.length <= MAX_RAW_LENGTH) {
    return FULL_MASK;
  }

  return `${raw.slice(0, PREVIEW_HEAD)}${ELLIPSIS}${raw.slice(-PREVIEW_TAIL)}`;
}
