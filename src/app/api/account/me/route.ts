import { deletionStatus } from "@/server/services/privacy";
import { exportStatus } from "@/server/services/privacy";
import { getProfile } from "@/server/services/profile";
import { securityOverview } from "@/server/services/security";

import { AppError } from "@/server/errors";
import { currentSession, fail, ok } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await currentSession();
    if (!session) throw new AppError("unauthenticated", "Sign in to continue.");
    const [profile, security, deletion, dataExport] = await Promise.all([
      getProfile(session.user_id),
      securityOverview(session),
      deletionStatus(session.user_id),
      exportStatus(session.user_id),
    ]);
    return ok({ profile, security, deletion, export: dataExport });
  } catch (err) {
    return fail(err);
  }
}
