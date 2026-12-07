/**
 * `clip` URL inspector.
 *
 * Everything here is deterministic and offline: WHATWG `URL` parsing, no DNS,
 * no HTTP, no reputation service. Rules:
 *
 *   WG-CLIP-008  dangerous non-HTTP(S) scheme
 *   WG-CLIP-009  userinfo host spoofing (`name@real-host`)
 *   WG-CLIP-010  punycode / mixed-script lookalike host
 *   WG-CLIP-011  OAuth consent, device-code or open-redirect lure
 *   WG-CLIP-012  raw IP host or direct program/script download
 *
 * Credential-bearing query values are replaced with `redactSecret` previews
 * before they appear in `normalizedUrl` or any evidence field.
 */

import { domainToUnicode } from "node:url";

import type { Finding } from "@/lib/core/contracts";
import { redactSecret } from "@/lib/security/redact";

import { CLIP_RULE_IDS } from "./clip-rules";
import { createClipFinding } from "./finding-factory";

/** Query parameters whose values are credentials, never evidence. */
export const SENSITIVE_QUERY_PARAMETERS: readonly string[] = Object.freeze([
  "access_token",
  "refresh_token",
  "id_token",
  "client_secret",
  "password",
  "token",
  "secret",
  "code",
]);

/** Schemes that execute, open local files or reach a local tool. */
export const DANGEROUS_SCHEMES: readonly string[] = Object.freeze([
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "ms-msdt:",
  "search-ms:",
  "ms-appinstaller:",
]);

/** Schemes that execute immediately rather than merely opening a handler. */
export const EXECUTING_SCHEMES: readonly string[] = Object.freeze([
  "javascript:",
  "data:",
  "vbscript:",
]);

export const PUNYCODE_LABEL_PREFIX = "xn--";

export const WELL_KNOWN_BRANDS: readonly string[] = Object.freeze([
  "microsoft",
  "google",
  "github",
  "apple",
  "okta",
  "paypal",
  "amazon",
  "discord",
  "npm",
]);

/** High-privilege OAuth scopes that deserve a second look. */
export const HIGH_PRIVILEGE_SCOPES: readonly string[] = Object.freeze([
  "mail.readwrite",
  "files.readwrite.all",
  "directory.accessasuser.all",
  "offline_access",
]);

/** Sign-in hosts where a broad scope is expected rather than suspicious. */
export const TRUSTED_AUTH_HOSTS: readonly string[] = Object.freeze([
  "login.microsoftonline.com",
  "login.microsoft.com",
  "login.live.com",
  "accounts.google.com",
  "github.com",
  "appleid.apple.com",
  "okta.com",
  "auth0.com",
]);

export const PROGRAM_EXTENSIONS: readonly string[] = Object.freeze([
  ".exe",
  ".msi",
  ".ps1",
  ".bat",
  ".cmd",
  ".vbs",
  ".hta",
  ".iso",
  ".lnk",
]);

export const AUTH_PATH_PATTERN = /\/(?:authorize|oauth|device)(?:[/.]|$)/i;
export const OAUTH_PARAMETERS: readonly string[] = Object.freeze([
  "client_id",
  "redirect_uri",
  "response_type",
  "scope",
  "user_code",
]);

const MAX_IPV4_OCTET = 255;
const IPV4_PATTERN = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const MAX_CLAIMED_HOST_CHARS = 120;

export class InvalidUrlError extends Error {
  constructor(rawUrl: string) {
    super(`"${rawUrl}" is not a valid web address.`);
    this.name = "InvalidUrlError";
  }
}

export interface ClipUrlInspectionOptions {
  readonly now?: Date;
}

export interface ClipUrlInspectionResult {
  readonly ok: boolean;
  readonly module: "clip";
  /** URL text with credential query values already redacted. */
  readonly normalizedUrl: string;
  readonly host: string;
  readonly findings: readonly Finding[];
}

function isIpv4Host(host: string): boolean {
  if (!IPV4_PATTERN.test(host)) {
    return false;
  }

  return host
    .split(".")
    .every((octet) => Number.parseInt(octet, 10) <= MAX_IPV4_OCTET);
}

function isIpv6Host(host: string): boolean {
  return host.startsWith("[") && host.endsWith("]");
}

function hasPunycodeLabel(host: string): boolean {
  return host
    .split(".")
    .some((label) => label.toLowerCase().startsWith(PUNYCODE_LABEL_PREFIX));
}

function hasMixedScript(host: string): boolean {
  return /[A-Za-z]/.test(host) && /[\u0370-\u04ff]/.test(host);
}

function matchedBrands(host: string): string[] {
  const unicodeHost = domainToUnicode(host).toLowerCase();

  return WELL_KNOWN_BRANDS.filter(
    (brand) => unicodeHost.includes(brand) && unicodeHost !== brand,
  );
}

function isTrustedAuthHost(host: string): boolean {
  const lower = host.toLowerCase();

  return TRUSTED_AUTH_HOSTS.some((trusted) => lower === trusted || lower.endsWith(`.${trusted}`));
}

function redactQuery(url: URL): string {
  const redacted = new URL(url.toString());
  const names = [...new Set(redacted.searchParams.keys())];

  for (const name of names) {
    if (!SENSITIVE_QUERY_PARAMETERS.includes(name.toLowerCase())) {
      continue;
    }

    const value = redacted.searchParams.get(name);

    if (value !== null && value.length > 0) {
      redacted.searchParams.set(name, redactSecret(value));
    }
  }

  return redacted.toString();
}

function parseRedirectHost(url: URL): string | null {
  const redirect = url.searchParams.get("redirect_uri");

  if (redirect === null || redirect.trim().length === 0) {
    return null;
  }

  try {
    return new URL(redirect).hostname;
  } catch {
    return null;
  }
}

function oauthReasons(url: URL): string[] {
  const reasons: string[] = [];
  const path = url.pathname;
  const params = url.searchParams;
  const onAuthPath = AUTH_PATH_PATTERN.test(path);
  const hasOauthParameter = OAUTH_PARAMETERS.some((name) => params.has(name));

  if (!onAuthPath && !hasOauthParameter) {
    return reasons;
  }

  const redirectHost = parseRedirectHost(url);

  if (redirectHost !== null && redirectHost.toLowerCase() !== url.hostname.toLowerCase()) {
    reasons.push("the sign-in finishes on a different site");
  }

  const scope = params.get("scope") ?? "";
  const scopes = scope.split(/\s+/).filter((entry) => entry.length > 0);
  const privileged = scopes.filter((entry) =>
    HIGH_PRIVILEGE_SCOPES.includes(entry.toLowerCase()),
  );

  if (privileged.length > 0 && !isTrustedAuthHost(url.hostname)) {
    reasons.push("it asks for wide access on an unexpected site");
  }

  if (params.has("user_code") || /\/device(?:[/.]|$)/i.test(path)) {
    reasons.push("it asks you to type a device code");
  }

  return reasons;
}

/**
 * Inspect one copied URL.
 *
 * Throws `InvalidUrlError` for empty or unparseable input; the CLI maps that to
 * exit `2`.
 */
export function inspectClipboardUrl(
  rawUrl: string,
  options: ClipUrlInspectionOptions = {},
): ClipUrlInspectionResult {
  const trimmed = rawUrl.trim();

  if (trimmed.length === 0) {
    throw new InvalidUrlError(rawUrl);
  }

  let url: URL;

  try {
    url = new URL(trimmed);
  } catch {
    throw new InvalidUrlError(rawUrl);
  }

  const now = options.now ?? new Date();
  const normalizedUrl = redactQuery(url);
  const host = url.hostname;
  const findings: Finding[] = [];

  const scheme = url.protocol.toLowerCase();

  if (DANGEROUS_SCHEMES.includes(scheme)) {
    findings.push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.DANGEROUS_SCHEME,
        severity: EXECUTING_SCHEMES.includes(scheme) ? "critical" : "high",
        subject: host.length > 0 ? host : scheme,
        detail: `The link uses the ${scheme} scheme instead of http or https.`,
        evidence: {
          scheme,
          executing: EXECUTING_SCHEMES.includes(scheme),
        },
        location: { url: normalizedUrl },
        now,
      }),
    );
  }

  if (url.username.length > 0 || url.password.length > 0) {
    findings.push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.USERINFO_SPOOF,
        severity: "high",
        subject: host,
        detail: "The link carries a user name before @, which can disguise the real host.",
        evidence: {
          claimedHost: url.username.slice(0, MAX_CLAIMED_HOST_CHARS),
          realHost: host,
          hasPassword: url.password.length > 0,
        },
        location: { url: normalizedUrl },
        now,
      }),
    );
  }

  const punycode = hasPunycodeLabel(host);
  const mixedScript = hasMixedScript(domainToUnicode(host));
  const brands = matchedBrands(host);

  if (punycode || mixedScript) {
    findings.push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.PUNYCODE_LOOKALIKE,
        severity: "high",
        subject: host,
        detail: "The host uses encoded or mixed-script characters that can imitate a known brand.",
        evidence: {
          punycode,
          mixedScript,
          brands: brands.join(", "),
          unicodeHost: domainToUnicode(host).slice(0, MAX_CLAIMED_HOST_CHARS),
        },
        location: { url: normalizedUrl },
        now,
      }),
    );
  }

  const authReasons = oauthReasons(url);

  if (authReasons.length > 0) {
    findings.push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.OAUTH_ABUSE,
        severity: "high",
        subject: host,
        detail: "The sign-in link carries parameters commonly used to grant access to an attacker.",
        evidence: {
          reasons: authReasons.join("; "),
          path: url.pathname.slice(0, MAX_CLAIMED_HOST_CHARS),
          scope: (url.searchParams.get("scope") ?? "").slice(0, MAX_CLAIMED_HOST_CHARS),
          redirectHost: parseRedirectHost(url) ?? "",
        },
        location: { url: normalizedUrl },
        now,
      }),
    );
  }

  const extension = PROGRAM_EXTENSIONS.find((candidate) =>
    url.pathname.toLowerCase().endsWith(candidate),
  );
  const ipv4 = isIpv4Host(host);
  const ipv6 = isIpv6Host(host);

  if (extension !== undefined || ipv4 || ipv6) {
    const reasons: string[] = [];

    if (extension !== undefined) {
      reasons.push(`the link points straight at a ${extension} file`);
    }

    if (ipv4 || ipv6) {
      reasons.push("the link uses a numeric address instead of a name");
    }

    findings.push(
      createClipFinding({
        ruleId: CLIP_RULE_IDS.RISKY_DOWNLOAD,
        severity: extension !== undefined ? "high" : "medium",
        subject: host,
        detail: "The link downloads a program or uses a raw numeric address.",
        evidence: {
          reasons: reasons.join("; "),
          extension: extension ?? "",
          ipv4,
          ipv6,
        },
        location: { url: normalizedUrl },
        now,
      }),
    );
  }

  return {
    ok: findings.length === 0,
    module: "clip",
    normalizedUrl,
    host,
    findings,
  };
}
