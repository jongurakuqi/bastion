import { MfaInput, completeMfaWithCode } from "@/server/services/identity";

import { AppError } from "@/server/errors";
import { currentSession, fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const pending = await currentSession({ allowPending: true });
    if (!pending || pending.state !== "mfa_pending") throw new AppError("unauthenticated", "Sign in again to continue.");
    const input = MfaInput.parse(await request.json());
    const issued = await completeMfaWithCode(pending, input.code, await requestContext());
    await writeSession(issued);
    return ok({ status: "signed_in" });
  } catch (err) {
    return fail(err);
  }
}
