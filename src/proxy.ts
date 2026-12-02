/**
 * Dashboard page guard.
 *
 * Next.js 16 replaced `middleware.ts` with `proxy.ts`. The dashboard is a
 * local appliance, so every request whose `Host` is not this machine is refused
 * with `403` before a page renders. `slopguard ui` already binds `127.0.0.1`;
 * this guard covers the case where something else puts the app behind another
 * host name (a proxy, a tunnel, a hosts-file entry).
 */

import { NextResponse, type NextRequest } from "next/server";

import { hostnameFromHeader, isLoopbackHostname } from "@/lib/api/loopback";

const HTTP_FORBIDDEN = 403;

const LOOPBACK_ONLY_MESSAGE = "SlopGuard dashboard is loopback-only";

export function proxy(request: NextRequest): NextResponse {
  const host = request.headers.get("host") ?? request.nextUrl.host;

  if (isLoopbackHostname(hostnameFromHeader(host))) {
    return NextResponse.next();
  }

  return new NextResponse(`${LOOPBACK_ONLY_MESSAGE}\n`, {
    status: HTTP_FORBIDDEN,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
