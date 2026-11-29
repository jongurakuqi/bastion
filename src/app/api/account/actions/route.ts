import { DeleteInput, cancelScheduledDeletion, requestExport, runExportJobs, scheduleDeletion } from "@/server/services/privacy";
import {
  passkeyRegistrationOptions,
  registerPasskey,
  removePasskey,
} from "@/server/services/security";
import type { RegistrationResponseJSON } from "@/server/auth/webauthn";
import { z } from "zod";

import { AppError } from "@/server/errors";
import { authorizedSession, clearSessionCookies, fail, ok, requestContext } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await authorizedSession();
    const ctx = await requestContext();
    const body = (await request.json()) as { action?: string };
    switch (body.action) {
      case "export": {
        const status = await requestExport(session, ctx);
        await runExportJobs();
        return ok(status);
      }
      case "delete": {
        const status = await scheduleDeletion(session, DeleteInput.parse(body), ctx);
        await clearSessionCookies();
        return ok(status);
      }
      case "cancel_delete":
        return ok(await cancelScheduledDeletion(session, ctx));
      case "passkey_options":
        return ok(await passkeyRegistrationOptions(session));
      case "passkey_register": {
        const parsed = z.object({
          handle: z.string().min(10),
          name: z.string().min(1).max(64),
          response: z.custom<RegistrationResponseJSON>((v) => typeof v === "object" && v !== null),
        }).parse(body);
        return ok(await registerPasskey(session, parsed.handle, parsed.response, parsed.name, ctx));
      }
      case "passkey_remove": {
        const parsed = z.strictObject({ id: z.string().uuid() }).parse(body);
        await removePasskey(session, parsed.id, ctx);
        return ok({ status: "removed" });
      }
      default:
        throw new AppError("invalid_input", "Check the fields and try again.");
    }
  } catch (err) {
    return fail(err);
  }
}
