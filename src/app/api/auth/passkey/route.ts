import { passkeySignIn, passkeySignInOptions } from "@/server/services/identity";
import type { AuthenticationResponseJSON } from "@/server/auth/webauthn";

import { AppError } from "@/server/errors";
import { currentSession, fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(await passkeySignInOptions());
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { handle?: string; response?: AuthenticationResponseJSON };
    if (!body.handle || !body.response) throw new AppError("invalid_input", "Check the fields and try again.");
    const pending = await currentSession({ allowPending: true });
    const issued = await passkeySignIn(body.handle, body.response, await requestContext(), pending?.state === "mfa_pending" ? pending : null);
    await writeSession(issued);
    return ok({ status: "signed_in" });
  } catch (err) {
    return fail(err);
  }
}
