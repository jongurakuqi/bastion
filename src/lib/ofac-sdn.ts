// US Treasury OFAC SDN — server-side search against official Sanctions List Service.

const SLS_CANDIDATES = [
  "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN_ADVANCED.XML",
  "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.XML",
];
const USER_AGENT = "SovereignOracle/1.0 (compliance-console)";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 120_000;

export type OfacSearchKind = "all" | "individual" | "entity" | "vessel" | "aircraft";

export type OfacSearchHit = {
  id: string;
  name: string;
  type: string;
  programs: string[];
  remarks: string | null;
  score: number;
};

type CacheEntry = { xml: string; at: number };

let cache: CacheEntry | null = null;
let inflight: Promise<string> | null = null;

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeType(raw: string): string {
  const t = raw.trim().toLowerCase();
  if (t.includes("vessel")) return "vessel";
  if (t.includes("aircraft")) return "aircraft";
  if (t.includes("individual") || t.includes("person")) return "individual";
  if (t.includes("entity") || t.includes("organization")) return "entity";
  return raw.trim() || "unknown";
}

function kindMatches(kind: OfacSearchKind, entityType: string): boolean {
  if (kind === "all") return true;
  const t = entityType.toLowerCase();
  if (kind === "vessel") return t.includes("vessel");
  if (kind === "aircraft") return t.includes("aircraft");
  if (kind === "individual") return t.includes("individual") || t.includes("person");
  if (kind === "entity") return t.includes("entity") || t.includes("organization");
  return true;
}

function scoreName(query: string, name: string): number {
  const q = query.toLowerCase().trim();
  const n = name.toLowerCase();
  if (!q || !n) return 0;
  if (n === q) return 100;
  if (n.startsWith(q)) return 85;
  if (n.includes(q)) return 70;
  const parts = q.split(/\s+/).filter(Boolean);
  if (parts.length > 1 && parts.every((p) => n.includes(p))) return 60;
  return 0;
}

async function fetchSdnXml(): Promise<string> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.xml;

  if (inflight) return inflight;

  inflight = (async () => {
    let lastErr: Error | null = null;
    for (const url of SLS_CANDIDATES) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          headers: { "User-Agent": USER_AGENT, Accept: "application/xml,text/xml,*/*" },
          signal: controller.signal,
          next: { revalidate: 86400 },
        });
        if (!res.ok) {
          lastErr = new Error(`OFAC SLS HTTP ${res.status}`);
          continue;
        }
        const xml = await res.text();
        if (!xml.includes("<") || xml.length < 10_000) {
          lastErr = new Error("OFAC SLS returned empty payload");
          continue;
        }
        cache = { xml, at: Date.now() };
        return xml;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error("OFAC fetch failed");
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr ?? new Error("OFAC sanctions list unavailable");
  })();

  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

function parseEntities(xml: string): OfacSearchHit[] {
  const chunks = xml.split(/<entity[\s>]/i).slice(1);
  const out: OfacSearchHit[] = [];

  for (let i = 0; i < chunks.length; i++) {
    const block = chunks[i];
    const idMatch = block.match(/\bid="(\d+)"/i);
    const id = idMatch?.[1] ?? String(i);

    const typeMatch =
      block.match(/<entityType[^>]*>([^<]+)<\/entityType>/i) ??
      block.match(/<type[^>]*>([^<]+)<\/type>/i);
    const type = normalizeType(typeMatch?.[1] ?? "unknown");

    const names: string[] = [];
    const nameRe =
      /<(?:formattedFullName|formattedLastName|name|vesselName|aircraftName)[^>]*>([^<]+)</gi;
    let nm: RegExpExecArray | null;
    while ((nm = nameRe.exec(block))) {
      const v = decodeXml(nm[1]).trim();
      if (v && v.length > 1) names.push(v);
    }
    const name = names[0];
    if (!name) continue;

    const programs: string[] = [];
    const progRe = /<(?:sanctionsProgram|program)[^>]*>([^<]+)</gi;
    let pm: RegExpExecArray | null;
    while ((pm = progRe.exec(block))) {
      const p = decodeXml(pm[1]).trim();
      if (p) programs.push(p);
    }

    const remarksMatch = block.match(/<remarks[^>]*>([^<]*)</i);
    const remarks = remarksMatch ? decodeXml(remarksMatch[1]).trim() || null : null;

    out.push({
      id,
      name,
      type,
      programs: [...new Set(programs)].slice(0, 6),
      remarks,
      score: 0,
    });
  }

  return out;
}

let entityIndex: OfacSearchHit[] | null = null;
let indexXmlRef: string | null = null;

function getIndex(xml: string): OfacSearchHit[] {
  if (entityIndex && indexXmlRef === xml) return entityIndex;
  entityIndex = parseEntities(xml);
  indexXmlRef = xml;
  return entityIndex;
}

export async function searchOfacSdn(
  query: string,
  kind: OfacSearchKind = "all",
  limit = 20
): Promise<{ hits: OfacSearchHit[]; listDate: string | null; cached: boolean }> {
  const q = query.trim();
  if (q.length < 2) {
    return { hits: [], listDate: null, cached: Boolean(cache) };
  }

  const xml = await fetchSdnXml();
  const listDate =
    xml.match(/publicationDate="([^"]+)"/i)?.[1] ??
    xml.match(/<publicationDate>([^<]+)</i)?.[1] ??
    null;

  const hits = getIndex(xml)
    .filter((e) => kindMatches(kind, e.type))
    .map((e) => ({ ...e, score: scoreName(q, e.name) }))
    .filter((e) => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return { hits, listDate, cached: Boolean(cache && Date.now() - cache.at > 0) };
}

export async function ofacListReady(): Promise<boolean> {
  try {
    await fetchSdnXml();
    return true;
  } catch {
    return false;
  }
}
