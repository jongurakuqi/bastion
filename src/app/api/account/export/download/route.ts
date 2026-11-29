import { readFileSync } from "node:fs";

import { AppError } from "@/server/errors";
import { currentSession, fail, requestContext } from "@/server/http";
import { discardArchive, downloadExport } from "@/server/services/privacy";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await currentSession();
    if (!session) throw new AppError("unauthenticated", "Sign in to continue.");
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const file = await downloadExport(session, { token }, await requestContext());
    const bytes = readFileSync(file.file);
    discardArchive(file.file);
    return new Response(bytes, {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${file.filename}"`,
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    return fail(err);
  }
}
