/**
 * Loopback request guard.
 *
 * The dashboard is reachable only from this machine. Requests are accepted when
 * the URL they arrived on resolves to a loopback hostname, and — when a browser
 * supplies one — the `Origin` header agrees. A page from another origin cannot
 * drive the local API, and a DNS-rebinding host name is rejected outright.
 */

import { LOOPBACK_HOSTNAMES } from "@/lib/constants/ui";

const HEADER_HOST = "host";
const HEADER_ORIGIN = "origin";

function hostnameOf(value: string): string | null {
  const trimmed = value.trim();

  if (trimmed.length === 0) {
    return null;
  }

  try {
    return new URL(`http://${trimmed}`).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isLoopbackHostname(hostname: string | null): boolean {
  if (hostname === null) {
    return false;
  }

  return (LOOPBACK_HOSTNAMES as readonly string[]).includes(hostname.toLowerCase());
}

const OPAQUE_ORIGIN = "null";

/** Parse a `Host`-shaped header (`127.0.0.1:3005`, `[::1]:3005`, `host`). */
export function hostnameFromHeader(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  return hostnameOf(value);
}

function requestHost(request: Request): string | null {
  const header = request.headers.get(HEADER_HOST);

  if (header !== null && header.length > 0) {
    return header;
  }

  try {
    return new URL(request.url).host;
  } catch {
    return null;
  }
}

/**
 * True only for a request addressed to this machine from this machine.
 *
 * An opaque `Origin: null` (sandboxed iframe, `data:` document, `file:`) is
 * refused outright: it proves nothing about the caller, so it can never be
 * treated as a local page just because the URL it arrived on is loopback.
 */
export function isLoopbackRequest(request: Request): boolean {
  if (!isLoopbackHostname(hostnameOf(requestHost(request) ?? ""))) {
    return false;
  }

  const origin = request.headers.get(HEADER_ORIGIN);

  if (origin === null) {
    return true;
  }

  const normalized = origin.trim().toLowerCase();

  if (normalized.length === 0 || normalized === OPAQUE_ORIGIN) {
    return false;
  }

  try {
    return isLoopbackHostname(new URL(normalized).hostname);
  } catch {
    return false;
  }
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get(HEADER_ORIGIN);

  if (origin === null || origin.length === 0) {
    return true;
  }

  try {
    return new URL(origin).host === requestHost(request);
  } catch {
    return false;
  }
}
