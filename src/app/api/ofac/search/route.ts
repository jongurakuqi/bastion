import { searchOfacSdn, type OfacSearchKind } from "@/lib/ofac-sdn";

export const runtime = "nodejs";

const KINDS = new Set<OfacSearchKind>([
  "all",
  "individual",
  "entity",
  "vessel",
  "aircraft",
]);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") ?? "";
  const kindRaw = (searchParams.get("kind") ?? "all").toLowerCase();
  const kind = KINDS.has(kindRaw as OfacSearchKind) ? (kindRaw as OfacSearchKind) : "all";

  if (q.trim().length < 2) {
    return Response.json(
      { hits: [], listDate: null, error: "Enter at least 2 characters" },
      { status: 400 }
    );
  }

  try {
    const result = await searchOfacSdn(q, kind, 24);
    return Response.json(result, {
      headers: { "Cache-Control": "private, max-age=60" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "OFAC search unavailable";
    return Response.json({ hits: [], listDate: null, error: message }, { status: 503 });
  }
}
