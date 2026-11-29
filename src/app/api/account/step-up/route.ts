import { StepUpInput, stepUp } from "@/server/services/security";

import { authorizedSession, fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await authorizedSession();
    const issued = await stepUp(session, StepUpInput.parse(await request.json()), await requestContext());
    await writeSession(issued);
    return ok({ status: "confirmed", until: new Date(Date.now() + 5 * 60_000).toISOString() });
  } catch (err) {
    return fail(err);
  }
}
