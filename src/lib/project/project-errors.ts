/**
 * Plain-English translation of a raw project-action failure.
 *
 * The launcher shows everyday language first and the exact technical string
 * underneath, so a beginner can act without losing the detail an expert needs.
 */

const BYTE_LIMIT_HINT =
  "One of your project's packages has a very large history file on npm that exceeded the download limit.";

const NETWORK_HINT =
  "Could not reach the npm website — check your internet connection or uncheck Live mode.";

const GENERIC_HINT =
  "Something went wrong while checking this package. The exact detail is shown below.";

const NETWORK_MARKERS = [
  "fetch failed",
  "network",
  "timed out",
  "timeout",
  "econnrefused",
  "econnreset",
  "enotfound",
  "getaddrinfo",
] as const;

export function formatFriendlyActionError(rawMessage: string): string {
  const message = rawMessage.toLowerCase();

  if (message.includes("exceeded") && message.includes("byte")) {
    return BYTE_LIMIT_HINT;
  }

  if (NETWORK_MARKERS.some((marker) => message.includes(marker))) {
    return NETWORK_HINT;
  }

  return GENERIC_HINT;
}
