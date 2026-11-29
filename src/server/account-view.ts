import { currentSession } from "@/server/http";
import { deletionStatus, exportStatus } from "@/server/services/privacy";
import { getProfile } from "@/server/services/profile";
import { securityOverview } from "@/server/services/security";

/** The signed-in account, shaped the same way as GET /api/account/me. */
export async function accountOverview() {
  const session = await currentSession();
  if (!session) return null;
  const [profile, security, deletion, dataExport] = await Promise.all([
    getProfile(session.user_id),
    securityOverview(session),
    deletionStatus(session.user_id),
    exportStatus(session.user_id),
  ]);
  return { profile, security, deletion, export: dataExport };
}
