/**
 * Terminal output sanitizer.
 *
 * Any string that did not originate inside this process is untrusted: a
 * registry value, a package's install script, a filename, an email subject, a
 * URL. Before such a string reaches a terminal, a log line or a report, it
 * passes through here.
 *
 * Stripped:
 *   - CSI sequences (`ESC [ ... final byte`, and the C1 8-bit form)
 *   - OSC sequences (`ESC ] ... BEL` and `ESC ] ... ESC \`)
 *   - DCS / SOS / PM / APC strings (`ESC P|X|^|_ ... ESC \`)
 *   - every single-byte C1 control (`U+0080`–`U+009F`)
 *   - dangerous C0 controls: NUL-BS, VT, FF, SO-US, DEL
 *
 * Kept: `\n`, `\r`, `\t`, and all printable text including emoji.
 */

const ESC = "\u001b";

const ANSI_SEQUENCE = new RegExp(
  [
    // CSI, including private parameter bytes and intermediate bytes.
    `${ESC}\\[[0-?]*[ -/]*[@-~]`,
    // C1 CSI (0x9B) written directly in the text.
    "\u009b[0-?]*[ -/]*[@-~]",
    // OSC terminated by BEL or by ST.
    `${ESC}\\][\\s\\S]*?(?:\\u0007|${ESC}\\\\)`,
    // DCS, SOS, PM, APC terminated by ST.
    `${ESC}[PX^_][\\s\\S]*?${ESC}\\\\`,
    // Two-character escapes that take no string argument.
    `${ESC}[@-Z\\\\-_]`,
  ].join("|"),
  "g",
);

const C1_CONTROLS = /[\u0080-\u009f]/g;

/** C0 controls that are never legitimate in output; \n, \r and \t are excluded. */
const DANGEROUS_C0_CONTROLS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Remove escape sequences and control characters from untrusted text. */
export function sanitizeTerminalText(input: string): string {
  return input
    .replace(ANSI_SEQUENCE, "")
    .replace(C1_CONTROLS, "")
    .replace(DANGEROUS_C0_CONTROLS, "");
}

/**
 * Write to stdout through the sanitizer.
 *
 * This is the only place in the codebase allowed to call
 * `process.stdout.write` outside this module; the ESLint rule enforces it.
 */
export function safeWriteStdout(text: string): void {
  process.stdout.write(sanitizeTerminalText(text));
}

/** Write to stderr through the sanitizer. */
export function safeWriteStderr(text: string): void {
  process.stderr.write(sanitizeTerminalText(text));
}
