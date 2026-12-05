/**
 * Idempotent marker-block replacement.
 *
 * SlopGuard writes into files it does not own — a developer's `~/.bashrc`, their
 * PowerShell profile, a protected project's `AGENTS.md`. Each of those blocks is
 * wrapped in start/end marker comments, so running an install again refreshes
 * the block in place and never duplicates it, while everything outside the
 * markers is left byte-for-byte untouched.
 */

export interface MarkedBlockReplacement {
  content: string;
  changed: boolean;
}

/**
 * Replace the block between `startMarker` and `endMarker`, or append it when no
 * block exists yet. Line endings follow the host file, so a CRLF profile keeps
 * CRLF instead of mixing endings on every re-run.
 */
export function replaceMarkedBlock(
  source: string,
  block: string,
  startMarker: string,
  endMarker: string,
): MarkedBlockReplacement {
  const normalizedBlock = source.includes("\r\n") ? block.replace(/\n/g, "\r\n") : block;
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker);

  if (start !== -1 && end !== -1 && end > start) {
    const content = `${source.slice(0, start)}${normalizedBlock}${source.slice(end + endMarker.length)}`;

    return { content, changed: content !== source };
  }

  const separator = source.length === 0 ? "" : source.endsWith("\n") ? "\n" : "\n\n";

  return { content: `${source}${separator}${normalizedBlock}\n`, changed: true };
}
