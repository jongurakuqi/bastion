import { ResetCompleteInput, ResetRequestInput, completePasswordReset, requestPasswordReset } from "@/server/services/identity";

import { clearSessionCookies, fail, ok, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const ctx = await requestContext();
    if (body && typeof body === "object" && "token" in body) {
      const input = ResetCompleteInput.parse(body);
      const result = await completePasswordReset(input, ctx);
      await clearSessionCookies();
      return ok(result);
    }
    return ok(await requestPasswordReset(ResetRequestInput.parse(body), ctx));
  } catch (err) {
    return fail(err);
  }
}
