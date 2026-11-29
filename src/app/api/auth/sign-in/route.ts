import { SignInInput, signIn } from "@/server/services/identity";

import { fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = SignInInput.parse(await request.json());
    const result = await signIn(input, await requestContext());
    await writeSession(result.issued);
    if (result.kind === "mfa_required") return ok({ status: "mfa_required", methods: result.methods });
    return ok({ status: "signed_in" });
  } catch (err) {
    return fail(err);
  }
}
