import { NextResponse } from "next/server";

import { handleBenchmarkRun } from "@/lib/api/benchmark-handler";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const result = await handleBenchmarkRun(request);

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
