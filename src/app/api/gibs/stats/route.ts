import { currentSession } from "@/server/http";
import { gibsStats } from "@/server/gibs/stats";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  const session = await currentSession();
  if (!session) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  return Response.json(gibsStats());
}
