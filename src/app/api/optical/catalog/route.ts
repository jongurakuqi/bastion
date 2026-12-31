import { currentSession } from "@/server/http";
import { opticalProviders } from "@/server/optical/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    const session = await currentSession();
    if (!session) return Response.json({ error: "Sign in to load imagery." }, { status: 401 });
  }

  const providers = opticalProviders().map((provider) => ({
    id: provider.id,
    resolutionM: provider.resolutionM,
    coverage: provider.coverage,
    licence: provider.licence,
    enabled: provider.enabled,
    tiles: provider.getTiles(),
  }));
  return Response.json({ providers });
}
