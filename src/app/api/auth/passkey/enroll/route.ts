import { passkeyEnroll, passkeyEnrollOptions } from "@/server/services/identity";
import type { RegistrationResponseJSON } from "@/server/auth/webauthn";

import { AppError } from "@/server/errors";
import { fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return ok(await passkeyEnrollOptions());
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { handle?: string; response?: RegistrationResponseJSON };
    if (!body.handle || !body.response) throw new AppError("invalid_input", "Check the fields and try again.");
    const issued = await passkeyEnroll(body.handle, body.response, await requestContext());
    await writeSession(issued);
    return ok({ status: "signed_in" });
  } catch (err) {
    return fail(err);
  }
}
