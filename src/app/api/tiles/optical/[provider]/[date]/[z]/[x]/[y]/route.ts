import { currentSession, requestContext } from "@/server/http";
import { allowClient } from "@/server/gibs/limit";
import { serveOpticalTile } from "@/server/optical/proxy";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ provider: string; date: string; z: string; x: string; y: string }> },
) {
  const session = await currentSession();
  if (!session && process.env.NODE_ENV === "production") {
    return Response.json({ error: "Sign in to load imagery." }, { status: 401 });
  }
  const ctx = await requestContext();
  const client = ctx.ip || ctx.deviceId || session?.user_id || "local";
  if (!allowClient(client)) {
    return Response.json({ error: "Too many tile requests." }, { status: 429 });
  }

  const params = await context.params;
  const result = await serveOpticalTile(params);
  if (!result.ok) {
    return Response.json({ error: result.message }, { status: result.status });
  }
  return new Response(new Uint8Array(result.bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=60",
      "X-Bastion-Tile": result.cache,
      ...(result.acquired ? { "X-Bastion-Acquired": result.acquired } : {}),
    },
  });
}
