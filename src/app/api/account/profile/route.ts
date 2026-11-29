import { ProfilePatch, patchProfile } from "@/server/services/profile";

import { authorizedSession, fail, ok, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await authorizedSession();
    const patch = ProfilePatch.parse(await request.json());
    return ok(await patchProfile(session, patch, await requestContext()));
  } catch (err) {
    return fail(err);
  }
}
