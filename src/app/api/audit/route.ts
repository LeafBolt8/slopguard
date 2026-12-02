import { NextResponse } from "next/server";

import { isLoopbackRequest } from "@/lib/api/loopback";
import { readAuditStore } from "@/lib/store/audit-store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function GET(request: Request) {
  if (!isLoopbackRequest(request)) {
    return NextResponse.json(
      { error: "the audit API is loopback-only" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  return NextResponse.json(readAuditStore(), { headers: NO_STORE_HEADERS });
}
