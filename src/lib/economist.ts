// The Economist B2B Content API — "The World in Brief" (Espresso-style gobbets
// and chunks). Official docs: https://developer.economist.com/docs
// Endpoint reference: https://developer.economist.com/docs/v1/the-world-in-brief
//
// Auth: POST /v1/auth/login with client_id + client_secret → Bearer JWT (24h).
// Content: GET /v1/the-world-in-brief
// Credentials: contact economistpro@economist.com (Economist Pro Operations).

const BASE = "https://api.economist.com/eco/content/all/b2b-content-api";

type EconomistParagraph = { type: string; content?: string };
type EconomistGobbets = {
  type: "GOBBETS";
  headline?: string;
  gobbets?: EconomistParagraph[];
};
type EconomistChunk = {
  type: "CHUNK";
  headline?: string;
  components?: EconomistParagraph[];
};

type EconomistResponse = {
  data?: {
    url?: string;
    datePublished?: string;
    dateFirstPublished?: string;
    components?: (EconomistGobbets | EconomistChunk)[];
  };
};

export type EconomistItem = {
  body: string;
  headline?: string;
  url: string;
  kind: "gobbet" | "chunk";
};

export type EconomistBrief = {
  items: EconomistItem[];
  editionDate: string | null;
  url: string;
  source: "The Economist";
};

export function economistConfigured(): boolean {
  return Boolean(process.env.ECONOMIST_CLIENT_ID && process.env.ECONOMIST_CLIENT_SECRET);
}

let tokenCache: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string | null> {
  const clientId = process.env.ECONOMIST_CLIENT_ID;
  const clientSecret = process.env.ECONOMIST_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (tokenCache && Date.now() < tokenCache.expiresAt - 60_000) {
    return tokenCache.token;
  }

  try {
    const res = await fetch(`${BASE}/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: clientId, client_secret: clientSecret }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: { access_token?: string; expires_in?: number };
    };
    const token = json.data?.access_token;
    if (!token) return null;
    const ttl = (json.data?.expires_in ?? 86400) * 1000;
    tokenCache = { token, expiresAt: Date.now() + ttl };
    return token;
  } catch {
    return null;
  }
}

// Drop Espresso filler — quizzes, figure-of-the-day, brand stunts, etc.
function isTrivia(text: string): boolean {
  return (
    /figure of the day/i.test(text) ||
    /play dateline/i.test(text) ||
    /history quiz/i.test(text) ||
    /read the full story here/i.test(text) ||
    /potato chips designed to resemble/i.test(text) ||
    /more relatable to the public/i.test(text)
  );
}

function parseBrief(json: EconomistResponse): EconomistBrief | null {
  const data = json.data;
  if (!data?.components?.length) return null;

  const editionUrl = data.url ?? "https://www.economist.com/the-world-in-brief";
  const editionDate = data.datePublished ?? data.dateFirstPublished ?? null;
  const items: EconomistItem[] = [];

  for (const comp of data.components) {
    if (comp.type === "GOBBETS" && comp.gobbets) {
      for (const g of comp.gobbets) {
        const body = g.content?.trim();
        if (!body || g.type !== "PARAGRAPH" || isTrivia(body)) continue;
        items.push({ body, url: editionUrl, kind: "gobbet" });
      }
    }
    if (comp.type === "CHUNK" && comp.components) {
      const paras = comp.components
        .filter((c) => c.type === "PARAGRAPH" && c.content && !isTrivia(c.content))
        .map((c) => c.content!.trim());
      if (paras.length === 0) continue;
      // Skip culture/arts exhibition pieces unless geopolitically relevant.
      const headline = comp.headline ?? "";
      if (/turner|constable|tate britain|art exhibition/i.test(headline + paras.join(" "))) {
        continue;
      }
      items.push({
        body: paras.join(" "),
        headline: headline || undefined,
        url: editionUrl,
        kind: "chunk",
      });
    }
  }

  if (items.length === 0) return null;
  return {
    items,
    editionDate,
    url: editionUrl,
    source: "The Economist",
  };
}

export async function fetchEconomistBrief(): Promise<EconomistBrief | null> {
  const token = await getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${BASE}/v1/the-world-in-brief`, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 60 * 30 },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as EconomistResponse;
    return parseBrief(json);
  } catch {
    return null;
  }
}

export type EconomistNewsBlocks = {
  items: EconomistItem[];
  editionDate: string | null;
  url: string;
  available: boolean;
  source: "The Economist";
  reason?: string;
};

const emptyEconomistBlocks = (reason?: string): EconomistNewsBlocks => ({
  items: [],
  editionDate: null,
  url: "https://www.economist.com/the-world-in-brief",
  available: false,
  source: "The Economist",
  reason,
});

let economistBlocksCache: Promise<EconomistNewsBlocks> | null = null;

/** First N gobbets/chunks for Stellar country panel (cached per process). */
export async function getEconomistNewsBlocks(limit = 7): Promise<EconomistNewsBlocks> {
  if (!economistConfigured()) {
    return emptyEconomistBlocks("ECONOMIST_CLIENT_ID / ECONOMIST_CLIENT_SECRET not configured");
  }

  if (!economistBlocksCache) {
    economistBlocksCache = (async () => {
      const brief = await fetchEconomistBrief();
      if (!brief?.items.length) {
        return emptyEconomistBlocks("Economist World in Brief unavailable");
      }
      return {
        items: brief.items.slice(0, limit),
        editionDate: brief.editionDate,
        url: brief.url,
        available: true,
        source: "The Economist" as const,
      };
    })();
  }

  return economistBlocksCache;
}
