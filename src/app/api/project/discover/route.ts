import { NextResponse } from "next/server";

import { handleProjectDiscover } from "@/lib/api/project-handler";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function GET(request: Request) {
  const result = handleProjectDiscover(request);

  return NextResponse.json(result.body, { status: result.status, headers: NO_STORE_HEADERS });
}
