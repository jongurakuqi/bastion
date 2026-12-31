import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { currentSession } from "@/server/http";
import { latestRadarScene } from "@/server/gibs/radar";
import { buildCatalog } from "@/server/gibs/upstream";

const CATALOG_FILE = path.join(process.cwd(), ".data", "gibs-catalog.json");

type CatalogBody = Awaited<ReturnType<typeof buildCatalog>>;

async function remember(catalog: CatalogBody) {
  await mkdir(path.dirname(CATALOG_FILE), { recursive: true });
  await writeFile(CATALOG_FILE, JSON.stringify(catalog));
}

async function lastCatalog(): Promise<CatalogBody | null> {
  try {
    return JSON.parse(await readFile(CATALOG_FILE, "utf8")) as CatalogBody;
  } catch {
    return null;
  }
}

export const dynamic = "force-dynamic";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    const session = await currentSession();
    if (!session) return Response.json({ error: "Sign in to load imagery." }, { status: 401 });
  }
  try {
    const catalog = await buildCatalog();
    await remember(catalog);
    const radar = await latestRadarScene();
    return Response.json({
      ...catalog,
      radar,
      attribution: "Imagery: NASA GIBS / EOSDIS",
      sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/",
      note: "Near-live daily composites. Not a prediction and not medical guidance.",
    });
  } catch {
    const cached = await lastCatalog();
    if (!cached) return Response.json({ error: "The imagery catalogue is unavailable." }, { status: 502 });
    const radar = await latestRadarScene().catch(() => null);
    return Response.json({
      ...cached,
      radar,
      attribution: "Imagery: NASA GIBS / EOSDIS",
      sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/",
      note: "Near-live daily composites. Not a prediction and not medical guidance.",
      staleCatalog: true,
    });
  }
}
