import { NextResponse } from "next/server";

import { isLoopbackRequest, isSameOriginRequest } from "@/lib/api/loopback";
import { runModuleQuickCheck, UnknownModuleError } from "@/lib/dashboard/module-status";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

interface RouteContext {
  params: Promise<{ module: string }>;
}

/** `POST /api/check/:module`: run one shield's check and answer with its status. */
export async function POST(request: Request, context: RouteContext) {
  if (!isLoopbackRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "the check API is loopback-only" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "a check can only be started from this dashboard" },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const { module } = await context.params;

  try {
    const status = await runModuleQuickCheck(module);

    return NextResponse.json({ ok: true, status }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    if (error instanceof UnknownModuleError) {
      return NextResponse.json(
        {
          ok: false,
          error: `"${module}" is not one of the five shields on this computer`,
        },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { ok: false, error: "the check could not finish. Nothing was changed." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
