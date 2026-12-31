import { currentSession, requestContext } from "@/server/http";
import { allowClient } from "@/server/gibs/limit";
import { serveGibsTile } from "@/server/gibs/proxy";
import { noteReject } from "@/server/gibs/stats";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ layer: string; date: string; z: string; x: string; y: string }> },
) {
  const session = await currentSession();
  if (!session && process.env.NODE_ENV === "production") {
    noteReject();
    return Response.json({ error: "Sign in to load imagery." }, { status: 401 });
  }
  const ctx = await requestContext();
  const client = ctx.ip || ctx.deviceId || session?.user_id || "local";
  if (!allowClient(client)) {
    noteReject();
    return Response.json({ error: "Too many tile requests." }, { status: 429 });
  }

  const params = await context.params;
  const result = await serveGibsTile(params);
  if (!result.ok) {
    return Response.json({ error: result.message }, { status: result.status });
  }
  return new Response(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": result.contentType,
      "Cache-Control": "private, max-age=60",
      "X-Bastion-Tile": result.cache,
    },
  });
}
