import { NextResponse } from "next/server";

import { beginProvider, flowCode } from "@/server/services/oauth";
import { authReturn, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const url = await beginProvider("google", await requestContext());
    return NextResponse.redirect(url, 302);
  } catch (err) {
    return authReturn(flowCode("google", err));
  }
}
