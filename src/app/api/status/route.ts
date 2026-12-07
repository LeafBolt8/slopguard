import { NextResponse } from "next/server";

import { isLoopbackRequest } from "@/lib/api/loopback";
import { getAllModuleStatuses } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

/** `GET /api/status`: the command centre's five module states. */
export async function GET(request: Request) {
  if (!isLoopbackRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "the status API is loopback-only" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const modules = await getAllModuleStatuses();

    return NextResponse.json(
      { ok: true, modules, generatedAt: new Date().toISOString() },
      { headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "the status service could not read this computer's records" },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
