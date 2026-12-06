import { describe, expect, it } from "vitest";

import {
  SESSION_COOKIE_NAME,
  SESSION_ENV_VAR,
  SESSION_TOKEN_HEADER,
  buildSessionCookie,
  evaluateSessionRequest,
  tokensMatch,
} from "@/lib/core/session-guard";

const TOKEN = "s3cr3t-launch-token";
const ORIGIN = "http://127.0.0.1:3014";

function request(pathname: string, init: RequestInit = {}): Request {
  return new Request(`${ORIGIN}${pathname}`, init);
}

function requestWithToken(pathname: string, token: string): Request {
  return request(`${pathname}?t=${encodeURIComponent(token)}`);
}

const configured = { [SESSION_ENV_VAR]: TOKEN };

describe("tokensMatch", () => {
  it("accepts identical tokens", () => {
    expect(tokensMatch(TOKEN, TOKEN)).toBe(true);
  });

  it("rejects a token that differs anywhere", () => {
    expect(tokensMatch(TOKEN, `${TOKEN}x`)).toBe(false);
    expect(tokensMatch(TOKEN, TOKEN.slice(0, -1))).toBe(false);
    expect(tokensMatch("a", "b")).toBe(false);
  });

  it("rejects empty input against a real token", () => {
    expect(tokensMatch("", TOKEN)).toBe(false);
  });
});

describe("buildSessionCookie", () => {
  it("is HttpOnly, SameSite=Strict and path-scoped to the whole app", () => {
    const cookie = buildSessionCookie(TOKEN);

    expect(cookie.startsWith(`${SESSION_COOKIE_NAME}=`)).toBe(true);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    expect(cookie).toContain("Path=/");
  });
});

describe("evaluateSessionRequest without a configured token", () => {
  it("passes every request through so Module 1 behaviour is unchanged", () => {
    expect(evaluateSessionRequest(request("/"), {}).kind).toBe("passthrough");
    expect(evaluateSessionRequest(request("/status"), {}).kind).toBe("passthrough");
    expect(
      evaluateSessionRequest(request("/api/project/action", { method: "POST" }), {}).kind,
    ).toBe("passthrough");
  });

  it("treats an empty environment variable as unset", () => {
    expect(evaluateSessionRequest(request("/"), { [SESSION_ENV_VAR]: "" }).kind).toBe("passthrough");
    expect(evaluateSessionRequest(request("/"), { [SESSION_ENV_VAR]: "   " }).kind).toBe(
      "passthrough",
    );
  });
});

describe("evaluateSessionRequest token exchange", () => {
  it("exchanges a matching ?t= for a session cookie", () => {
    const decision = evaluateSessionRequest(requestWithToken("/", TOKEN), configured);

    expect(decision.kind).toBe("exchange");

    if (decision.kind !== "exchange") {
      return;
    }

    expect(decision.cookie).toContain(`${SESSION_COOKIE_NAME}=`);
    expect(decision.cookie).toContain("HttpOnly");
    expect(decision.cookie).toContain("SameSite=Strict");
    expect(decision.location).toBe(`${ORIGIN}/`);
  });

  it("redirects to the clean URL, keeping other query parameters", () => {
    const decision = evaluateSessionRequest(request(`/status?tab=apps&t=${TOKEN}`), configured);

    expect(decision.kind).toBe("exchange");

    if (decision.kind !== "exchange") {
      return;
    }

    expect(decision.location).toBe(`${ORIGIN}/status?tab=apps`);
    expect(decision.location).not.toContain("t=");
  });

  it("refuses a wrong ?t= instead of setting a cookie", () => {
    const decision = evaluateSessionRequest(requestWithToken("/", "wrong-token"), configured);

    expect(decision.kind).toBe("deny");

    if (decision.kind !== "deny") {
      return;
    }

    expect(decision.reason).toBe("invalid_token");
    expect(decision.status).toBe(403);
  });
});

describe("evaluateSessionRequest with a configured token", () => {
  it("allows a request carrying the session cookie", () => {
    const decision = evaluateSessionRequest(
      request("/", { headers: { cookie: `${SESSION_COOKIE_NAME}=${TOKEN}` } }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });

  it("allows a request carrying the token header", () => {
    const decision = evaluateSessionRequest(
      request("/", { headers: { [SESSION_TOKEN_HEADER]: TOKEN } }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });

  it("refuses a request with no cookie", () => {
    const decision = evaluateSessionRequest(request("/status"), configured);

    expect(decision.kind).toBe("deny");

    if (decision.kind !== "deny") {
      return;
    }

    expect(decision.reason).toBe("missing_session");
    expect(decision.status).toBe(403);
  });

  it("refuses a forged or stale cookie", () => {
    const decision = evaluateSessionRequest(
      request("/", { headers: { cookie: `${SESSION_COOKIE_NAME}=forged` } }),
      configured,
    );

    expect(decision.kind).toBe("deny");

    if (decision.kind !== "deny") {
      return;
    }

    expect(decision.reason).toBe("invalid_session");
  });

  it("mixes cookie parsing safely with unrelated cookies", () => {
    const decision = evaluateSessionRequest(
      request("/", { headers: { cookie: `theme=dark; ${SESSION_COOKIE_NAME}=${TOKEN}; other=1` } }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });

  it("exposes the health endpoint without a cookie", () => {
    expect(evaluateSessionRequest(request("/api/health"), configured).kind).toBe("allow");
  });

  it("still requires the cookie for other GET routes", () => {
    expect(evaluateSessionRequest(request("/api/healthz"), configured).kind).toBe("deny");
  });
});

describe("evaluateSessionRequest mutation guard", () => {
  const cookie = { cookie: `${SESSION_COOKIE_NAME}=${TOKEN}` };

  it("allows a same-origin POST", () => {
    const decision = evaluateSessionRequest(
      request("/api/check/slop", {
        method: "POST",
        headers: { ...cookie, "sec-fetch-site": "same-origin" },
      }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });

  it("allows a POST with no Sec-Fetch-Site (a local CLI or curl)", () => {
    const decision = evaluateSessionRequest(
      request("/api/check/slop", { method: "POST", headers: cookie }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });

  it("refuses a cross-site POST", () => {
    const decision = evaluateSessionRequest(
      request("/api/check/slop", {
        method: "POST",
        headers: { ...cookie, "sec-fetch-site": "cross-site" },
      }),
      configured,
    );

    expect(decision.kind).toBe("deny");

    if (decision.kind !== "deny") {
      return;
    }

    expect(decision.reason).toBe("cross_site");
  });

  it("refuses a same-site (sibling subdomain) POST", () => {
    const decision = evaluateSessionRequest(
      request("/api/check/slop", {
        method: "PUT",
        headers: { ...cookie, "sec-fetch-site": "same-site" },
      }),
      configured,
    );

    expect(decision.kind).toBe("deny");
  });

  it("does not apply the mutation guard to reads", () => {
    const decision = evaluateSessionRequest(
      request("/status", { headers: { ...cookie, "sec-fetch-site": "cross-site" } }),
      configured,
    );

    expect(decision.kind).toBe("allow");
  });
});
