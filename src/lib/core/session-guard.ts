/**
 * Per-launch session guard.
 *
 * The launcher picks a random token, opens the browser at `?t=<token>` and the
 * server trades that token for an `HttpOnly; SameSite=Strict` cookie. A local
 * web page cannot guess the token, cannot read the cookie, and cannot replay it
 * cross-origin.
 *
 * Backward compatibility is deliberate: when `WONDERGUARD_SESSION_TOKEN` is not
 * set (development, Vitest, the existing Playwright suite), every request is a
 * passthrough and the loopback `Host`/`Origin` guard in `src/proxy.ts` remains
 * the only check. Nothing changes for Module 1 unless a launcher starts it.
 */

import { createHash, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE_NAME = "wg_session";
export const SESSION_TOKEN_PARAM = "t";
export const SESSION_TOKEN_HEADER = "x-wonderguard-token";
export const SESSION_ENV_VAR = "WONDERGUARD_SESSION_TOKEN";
/** The one route readable without a cookie: it answers with a nonce and nothing else. */
export const SESSION_PUBLIC_PATH = "/api/health";

export const SESSION_COOKIE_ATTRIBUTES = "Path=/; HttpOnly; SameSite=Strict";

export const HTTP_FORBIDDEN = 403;
export const HTTP_FOUND = 302;

export type SessionDenyReason =
  | "missing_session"
  | "invalid_session"
  | "invalid_token"
  | "cross_site";

export type SessionDecision =
  | { readonly kind: "passthrough" }
  | { readonly kind: "exchange"; readonly cookie: string; readonly location: string }
  | { readonly kind: "allow" }
  | {
      readonly kind: "deny";
      readonly reason: SessionDenyReason;
      readonly status: typeof HTTP_FORBIDDEN;
      readonly message: string;
    };

const DENY_MESSAGES: Readonly<Record<SessionDenyReason, string>> = Object.freeze({
  missing_session: "This page needs the link Wonder Guard opened, not a typed address.",
  invalid_session: "That session is not valid any more. Open Wonder Guard again.",
  invalid_token: "That launch link is not valid. Open Wonder Guard again.",
  cross_site: "Another site tried to use Wonder Guard. The request was refused.",
});

function deny(reason: SessionDenyReason): SessionDecision {
  return {
    kind: "deny",
    reason,
    status: HTTP_FORBIDDEN,
    message: DENY_MESSAGES[reason],
  };
}

/**
 * The guard reads only string values, so it takes a plain map rather than the
 * augmented `NodeJS.ProcessEnv` this repository declares elsewhere.
 */
export type SessionEnvironment = Readonly<Record<string, string | undefined>>;

/** Read the configured launch token; an empty value counts as not configured. */
export function getConfiguredSessionToken(env: SessionEnvironment = process.env): string | null {
  const raw = env[SESSION_ENV_VAR];

  if (typeof raw !== "string") {
    return null;
  }

  const trimmed = raw.trim();

  return trimmed.length === 0 ? null : trimmed;
}

/**
 * Constant-time token comparison.
 *
 * Both values are hashed first, so equal-length comparison is safe and a length
 * difference cannot short-circuit before the comparison runs.
 */
export function tokensMatch(expected: string, received: string): boolean {
  if (expected.length === 0 || received.length === 0) {
    return false;
  }

  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const receivedDigest = createHash("sha256").update(received, "utf8").digest();

  return timingSafeEqual(expectedDigest, receivedDigest);
}

export function buildSessionCookie(token: string): string {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; ${SESSION_COOKIE_ATTRIBUTES}`;
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (cookieHeader === null) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");

    if (separator === -1) {
      continue;
    }

    const key = part.slice(0, separator).trim();

    if (key !== name) {
      continue;
    }

    const raw = part.slice(separator + 1).trim();

    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  return null;
}

function isReadMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

/**
 * Decide what to do with one request.
 *
 * Order matters: the mutation-origin guard runs before any credential check, so
 * a cross-site POST is refused even if it somehow carries a valid cookie.
 */
export function evaluateSessionRequest(
  request: Request,
  env: SessionEnvironment = process.env,
): SessionDecision {
  const token = getConfiguredSessionToken(env);

  if (token === null) {
    return { kind: "passthrough" };
  }

  const method = request.method.toUpperCase();
  const readOnly = isReadMethod(method);

  if (!readOnly) {
    const site = request.headers.get("sec-fetch-site");

    if (site !== null && site !== "same-origin" && site !== "none") {
      return deny("cross_site");
    }
  }

  const url = new URL(request.url);

  if (readOnly && url.pathname === SESSION_PUBLIC_PATH) {
    return { kind: "allow" };
  }

  if (readOnly) {
    const launchToken = url.searchParams.get(SESSION_TOKEN_PARAM);

    if (launchToken !== null) {
      if (!tokensMatch(token, launchToken)) {
        return deny("invalid_token");
      }

      url.searchParams.delete(SESSION_TOKEN_PARAM);

      return {
        kind: "exchange",
        cookie: buildSessionCookie(token),
        location: url.toString(),
      };
    }
  }

  const cookieToken = readCookieValue(request.headers.get("cookie"), SESSION_COOKIE_NAME);

  if (cookieToken !== null) {
    return tokensMatch(token, cookieToken) ? { kind: "allow" } : deny("invalid_session");
  }

  const headerToken = request.headers.get(SESSION_TOKEN_HEADER);

  if (headerToken !== null) {
    return tokensMatch(token, headerToken) ? { kind: "allow" } : deny("invalid_session");
  }

  return deny("missing_session");
}
