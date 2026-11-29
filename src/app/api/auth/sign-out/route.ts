import { signOut } from "@/server/services/identity";

import { clearSessionCookies, currentSession, fail, ok, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const session = await currentSession({ allowPending: true });
    if (session) await signOut(session, await requestContext());
    await clearSessionCookies();
    return ok({ status: "signed_out" });
  } catch (err) {
    return fail(err);
  }
}
