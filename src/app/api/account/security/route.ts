import {
  EmailChangeInput,
  PasswordChangeInput,
  SessionIdInput,
  TotpConfirmInput,
  beginTotp,
  changePassword,
  confirmTotp,
  regenerateRecoveryCodes,
  removeRecoveryEmail,
  requestPrimaryEmailChange,
  restoreOtherSession,
  revokeAllOtherSessions,
  revokeOtherSession,
  setRecoveryEmail,
} from "@/server/services/security";
import { z } from "zod";

import { authorizedSession, fail, ok, requestContext, writeSession } from "@/server/http";

export const dynamic = "force-dynamic";

const Action = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("revoke"), sessionId: z.string().uuid() }),
  z.strictObject({ action: z.literal("restore"), sessionId: z.string().uuid() }),
  z.strictObject({ action: z.literal("revoke_others") }),
  z.strictObject({ action: z.literal("password"), password: z.string() }),
  z.strictObject({ action: z.literal("totp_begin") }),
  z.strictObject({ action: z.literal("totp_confirm"), code: z.string() }),
  z.strictObject({ action: z.literal("recovery_codes") }),
  z.strictObject({ action: z.literal("recovery_email"), email: z.string() }),
  z.strictObject({ action: z.literal("recovery_email_remove") }),
  z.strictObject({ action: z.literal("primary_email"), email: z.string() }),
]);

export async function POST(request: Request) {
  try {
    const session = await authorizedSession();
    const ctx = await requestContext();
    const body = Action.parse(await request.json());
    switch (body.action) {
      case "revoke":
        return ok(await revokeOtherSession(session, SessionIdInput.parse({ sessionId: body.sessionId }).sessionId, ctx));
      case "restore":
        await restoreOtherSession(session, body.sessionId, ctx);
        return ok({ status: "restored" });
      case "revoke_others":
        return ok(await revokeAllOtherSessions(session, ctx));
      case "password": {
        const issued = await changePassword(session, PasswordChangeInput.parse({ password: body.password }).password, ctx);
        await writeSession(issued);
        return ok({ status: "changed" });
      }
      case "totp_begin":
        return ok(await beginTotp(session));
      case "totp_confirm":
        return ok(await confirmTotp(session, TotpConfirmInput.parse({ code: body.code }).code, ctx));
      case "recovery_codes":
        return ok({ codes: await regenerateRecoveryCodes(session, ctx) });
      case "recovery_email":
        await setRecoveryEmail(session, EmailChangeInput.parse({ email: body.email }).email, ctx);
        return ok({ status: "sent" });
      case "recovery_email_remove":
        await removeRecoveryEmail(session, ctx);
        return ok({ status: "removed" });
      case "primary_email":
        await requestPrimaryEmailChange(session, EmailChangeInput.parse({ email: body.email }).email, ctx);
        return ok({ status: "sent" });
      default: {
        const never: never = body;
        return never;
      }
    }
  } catch (err) {
    return fail(err);
  }
}
