import { NextResponse } from "next/server";

import { verifyEmailToken } from "@/server/services/identity";

import { requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  try {
    await verifyEmailToken(token, await requestContext());
    return NextResponse.redirect(new URL("/sign-in?verified=1", request.url));
  } catch {
    return NextResponse.redirect(new URL("/sign-in?verified=0", request.url));
  }
}
