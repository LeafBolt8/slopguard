/**
 * Dashboard page guard.
 *
 * Next.js 16 replaced `middleware.ts` with `proxy.ts`. The dashboard is a
 * local appliance, so two checks run before a page renders:
 *
 *   1. Loopback host. A request whose `Host` is not this machine is refused
 *      with `403`, even if something put the app behind a tunnel or a
 *      hosts-file entry.
 *   2. Per-launch session. When the launcher supplies
 *      `WONDERGUARD_SESSION_TOKEN`, the first request must carry `?t=<token>`;
 *      it is traded for an `HttpOnly; SameSite=Strict` cookie and the browser is
 *      redirected to the clean URL. Later requests need the cookie. When the
 *      variable is unset — dev, Vitest, the existing Playwright suite — this
 *      check passes everything through and the loopback guard alone applies.
 */

import { NextResponse, type NextRequest } from "next/server";

import { hostnameFromHeader, isLoopbackHostname } from "@/lib/api/loopback";
import {
  HTTP_FORBIDDEN,
  HTTP_FOUND,
  SESSION_PUBLIC_PATH,
  evaluateSessionRequest,
} from "@/lib/core/session-guard";

const LOOPBACK_ONLY_MESSAGE = "Wonder Guard dashboard is loopback-only";

function textResponse(message: string, status: number): NextResponse {
  return new NextResponse(`${message}\n`, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export function proxy(request: NextRequest): NextResponse {
  const host = request.headers.get("host") ?? request.nextUrl.host;

  if (!isLoopbackHostname(hostnameFromHeader(host))) {
    return textResponse(LOOPBACK_ONLY_MESSAGE, HTTP_FORBIDDEN);
  }

  const decision = evaluateSessionRequest(request, process.env);

  switch (decision.kind) {
    case "passthrough":
      return NextResponse.next();

    case "exchange": {
      const response = NextResponse.redirect(decision.location, HTTP_FOUND);
      response.headers.append("set-cookie", decision.cookie);
      response.headers.set("cache-control", "no-store");
      return response;
    }

    case "allow": {
      // The launcher's readiness probe answers with a nonce and nothing else.
      if (request.nextUrl.pathname === SESSION_PUBLIC_PATH) {
        return NextResponse.json(
          { ok: true, nonce: request.nextUrl.searchParams.get("nonce") ?? "" },
          { headers: { "cache-control": "no-store" } },
        );
      }

      return NextResponse.next();
    }

    case "deny":
      return textResponse(decision.message, decision.status);
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
