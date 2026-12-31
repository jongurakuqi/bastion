import { gibsStats } from "@/server/gibs/stats";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "Not found." }, { status: 404 });
  }
  return Response.json(gibsStats());
}
