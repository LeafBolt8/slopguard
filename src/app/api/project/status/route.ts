import { NextResponse } from "next/server";

import { handleProjectStatus } from "@/lib/api/project-handler";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export function GET(request: Request) {
  const result = handleProjectStatus(request);

  return NextResponse.json(result.body, { status: result.status, headers: NO_STORE_HEADERS });
}
