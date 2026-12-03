import { NextResponse } from "next/server";

import { handleProjectBrowse } from "@/lib/api/project-handler";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export async function POST(request: Request) {
  const result = await handleProjectBrowse(request);

  return NextResponse.json(result.body, { status: result.status, headers: NO_STORE_HEADERS });
}
