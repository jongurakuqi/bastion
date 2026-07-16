import Anthropic from "@anthropic-ai/sdk";
import type { CountrySnapshot } from "./worldbank";
import type { PolicyRates } from "./policyrates";

export type Outlook = "EXPANSION" | "STABLE" | "SLOWDOWN" | "STRESS";

export type Analysis = {
  headline: string;
  outlook: Outlook;
  riskScore: number; // 0-100, higher = more risk
  gdpPerCapitaUsd: number | null;
  economy: string;
  drivers: string[];
  risks: string[];
  tradeAndExternal: string;
  costOfLiving: string;
  investmentClimate: string;
  studentAdvice: string;
  recommendedFields: string[];
  plainExplanation: string;
  source: "anthropic" | "heuristic";
};

const blocAuthority: Record<string, string> = {
  FED: "the U.S. Federal Reserve",
  ECB: "the European Central Bank",
  BOE: "the Bank of England",
  BOJ: "the Bank of Japan",
  PBOC: "the People's Bank of China",
  OTHER: "the national central bank",
};

const fmt = (v: number | null, suffix = "") =>
  v === null ? "n/a" : `${v.toFixed(1)}${suffix}`;
const money = (v: number | null) =>
  v === null ? "n/a" : `$${Math.round(v).toLocaleString()}`;
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const tidy = (s: string) => s.replace(/\s{2,}/g, " ").trim();

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );
}

function overlapRatio(a: string, b: string): number {
  const A = tokenize(a);
  const B = tokenize(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / Math.min(A.size, B.size);
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Strip repeated sentences/bullets so each section reads once, in order. */
export function dedupeAnalysis(analysis: Analysis): Analysis {
  const seen = new Set<string>();
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

  const isDup = (text: string): boolean => {
    const n = norm(text);
    if (n.length < 10) return false;
    if (seen.has(n)) return true;
    for (const prev of seen) {
      if (overlapRatio(text, prev) > 0.62) return true;
    }
    return false;
  };

  const mark = (text: string) => {
    const n = norm(text);
    if (n.length >= 10) seen.add(n);
  };

  const uniqueParagraph = (text: string, minSentences = 1): string => {
    const kept = splitSentences(text).filter((s) => {
      if (isDup(s)) return false;
      mark(s);
      return true;
    });
    if (kept.length >= minSentences) return kept.join(" ");
    const first = splitSentences(text)[0];
    if (first && !isDup(first)) {
      mark(first);
      return first;
    }
    return kept.join(" ") || text;
  };

  const uniqueBullets = (items: string[]): string[] =>
    items.filter((item) => {
      if (isDup(item)) return false;
      mark(item);
      return true;
    });

  const economy = uniqueParagraph(analysis.economy, 1);
  const drivers = uniqueBullets(analysis.drivers);
  const risks = uniqueBullets(analysis.risks);
  const tradeAndExternal = uniqueParagraph(analysis.tradeAndExternal, 1);
  const costOfLiving = uniqueParagraph(analysis.costOfLiving, 1);
  const investmentClimate = uniqueParagraph(analysis.investmentClimate, 1);
  const studentAdvice = uniqueParagraph(analysis.studentAdvice, 1);

  let plainExplanation = uniqueParagraph(analysis.plainExplanation, 1);
  if (overlapRatio(plainExplanation, economy) > 0.42) plainExplanation = "";

  return {
    ...analysis,
    economy: tidy(economy),
    drivers: drivers.map(tidy),
    risks: risks.map(tidy),
    tradeAndExternal: tidy(tradeAndExternal),
    costOfLiving: tidy(costOfLiving),
    investmentClimate: tidy(investmentClimate),
    studentAdvice: tidy(studentAdvice),
    plainExplanation: tidy(plainExplanation),
  };
}

// --- seeded RNG: country-specific base + per-request salt for fresh phrasing ---
function seedFrom(snap: CountrySnapshot, variationSalt = 0): number {
  const minuteBucket = Math.floor(Date.now() / 60_000);
  let h = 2166136261;
  const basis =
    snap.iso3 +
    String(minuteBucket) +
    Object.values(snap.latest)
      .map((v) => (v === null ? "x" : Math.round(v).toString()))
      .join(",");
  for (let i = 0; i < basis.length; i++) {
    h ^= basis.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h ^ variationSalt ^ Math.imul(minuteBucket, 0x517cc1b7)) >>> 0;
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Choose a phrasing not yet used in this dossier (variety guarantee).
function makePicker(rng: () => number) {
  const used = new Set<string>();
  return (options: string[]): string => {
    const fresh = options.filter((o) => !used.has(o));
    const pool = fresh.length ? fresh : options;
    const choice = pool[Math.floor(rng() * pool.length)];
    used.add(choice);
    return choice;
  };
}

export function heuristicAnalysis(
  snap: CountrySnapshot,
  bloc: string,
  rates: PolicyRates,
  variationSalt = 0
): Analysis {
  const L = snap.latest;
  const growth = L.gdpGrowth;
  const inflation = L.inflation;
  const unemployment = L.unemployment;
  const debt = L.govDebt;
  const cab = L.currentAccount;
  const exports = L.exports;
  const fdi = L.fdi;
  const realRate = L.realInterest;
  const perCapita = L.gdpPerCapita;
  const life = L.lifeExpectancy;
  const name = snap.countryName;

  const rng = mulberry32(seedFrom(snap, variationSalt));
  const pick = makePicker(rng);

  // --- risk + outlook ---
  let risk = 30;
  if (growth !== null) risk += growth < 0 ? 25 : growth < 1.5 ? 12 : growth > 4 ? -8 : 0;
  if (inflation !== null) risk += inflation > 8 ? 22 : inflation > 4 ? 11 : inflation < 0 ? 8 : 0;
  if (unemployment !== null) risk += unemployment > 10 ? 15 : unemployment > 6 ? 6 : 0;
  if (debt !== null) risk += debt > 100 ? 12 : debt > 70 ? 5 : 0;
  if (cab !== null) risk += cab < -5 ? 8 : cab < -2 ? 3 : 0;
  risk = Math.max(2, Math.min(98, Math.round(risk)));

  let outlook: Outlook = "STABLE";
  if (risk >= 70) outlook = "STRESS";
  else if (risk >= 50) outlook = "SLOWDOWN";
  else if (growth !== null && growth >= 3 && risk < 40) outlook = "EXPANSION";

  const authority = blocAuthority[bloc] ?? blocAuthority.OTHER;
  const anchor =
    bloc === "FED"
      ? { label: "the Fed funds rate", value: rates.fedFunds?.value ?? null }
      : bloc === "ECB"
      ? { label: "the ECB main refinancing rate", value: rates.ecbMainRefi?.value ?? null }
      : { label: "the global cost of money", value: rates.fedFunds?.value ?? null };

  // --- economy (overall) ---
  const tempo = pick(
    growth === null
      ? ["holding broadly steady", "treading water on the latest reading", "in a data-thin patch"]
      : growth < 0
      ? ["contracting outright", "shrinking on the year", "in reverse gear", "losing altitude"]
      : growth < 1.5
      ? ["grinding forward slowly", "barely advancing", "stuck in low gear", "creeping along"]
      : growth < 3
      ? ["expanding at a measured clip", "growing moderately", "advancing steadily", "ticking along"]
      : ["powering ahead", "running hot", "expanding briskly", "firing on most cylinders"]
  );
  const priceFrag = pick(
    inflation === null
      ? ["price data is incomplete", "inflation readings are murky"]
      : inflation > 8
      ? [`prices are climbing sharply (${fmt(inflation, "%")})`, `inflation is biting hard at ${fmt(inflation, "%")}`]
      : inflation > 4
      ? [`inflation is still warm at ${fmt(inflation, "%")}`, `price pressures linger near ${fmt(inflation, "%")}`]
      : inflation < 0
      ? [`prices are slipping (${fmt(inflation, "%")})`, `mild deflation of ${fmt(inflation, "%")} has set in`]
      : [`inflation is tame near ${fmt(inflation, "%")}`, `prices stay well-anchored around ${fmt(inflation, "%")}`]
  );
  const laborFrag = pick(
    unemployment === null
      ? ["labor data is patchy"]
      : unemployment > 10
      ? [`joblessness is elevated at ${fmt(unemployment, "%")}`, `the labor market is strained (${fmt(unemployment, "%")} unemployed)`]
      : unemployment > 6
      ? [`unemployment is middling at ${fmt(unemployment, "%")}`, `the jobs picture is soft (${fmt(unemployment, "%")})`]
      : [`the labor market is tight (${fmt(unemployment, "%")} unemployed)`, `hiring is healthy at ${fmt(unemployment, "%")} unemployment`]
  );
  const wealthFrag = pick(
    perCapita === null
      ? ["with per-capita income data still thin"]
      : perCapita >= 50_000
      ? [
          `at a wealthy ${money(perCapita)} GDP per capita`,
          `with output near ${money(perCapita)} per person — a high-income base`,
          `running ${money(perCapita)} of GDP per head, among the upper tier globally`,
        ]
      : perCapita >= 20_000
      ? [
          `at ${money(perCapita)} GDP per capita — solidly middle-to-upper income`,
          `with roughly ${money(perCapita)} of output per person`,
          `supporting ${money(perCapita)} GDP per head`,
        ]
      : perCapita >= 8_000
      ? [
          `at ${money(perCapita)} GDP per capita — a developing middle-income base`,
          `with about ${money(perCapita)} of output per person`,
          `near ${money(perCapita)} GDP per head`,
        ]
      : [
          `at a modest ${money(perCapita)} GDP per capita`,
          `with only ${money(perCapita)} of output per person — a lower-income starting point`,
          `around ${money(perCapita)} GDP per head, leaving limited fiscal slack per citizen`,
        ]
  );
  const economy =
    `${name}'s economy is ${tempo}, ${wealthFrag}; ${priceFrag}, and ${laborFrag}. ` +
    cap(
      pick([
        `policy is anchored by ${authority}, where ${anchor.label} sits near ${fmt(anchor.value, "%")} — the key dial for borrowing, the currency, and hiring this year.`,
        `much hinges on ${authority}: with ${anchor.label} around ${fmt(anchor.value, "%")}, the cost of money will shape credit and jobs over the next twelve months.`,
        `${authority} holds the steering wheel, and ${anchor.label} near ${fmt(anchor.value, "%")} sets the tone for loans, the exchange rate, and the labor market ahead.`,
      ])
    );

  // --- drivers / risks ---
  const drivers: string[] = [];
  if (growth !== null && growth > 2.5) drivers.push(pick(["Output running above trend, pulling jobs and incomes up", "Robust growth widening the tax base and demand", "Strong activity giving the economy genuine momentum"]));
  if (inflation !== null && inflation >= 1 && inflation <= 4) drivers.push(pick(["Inflation close to target, handing policymakers room to maneuver", "Well-behaved prices preserving household purchasing power"]));
  if (unemployment !== null && unemployment < 5) drivers.push(pick(["A tight jobs market tilting bargaining power toward workers", "Low unemployment underpinning consumer spending"]));
  if (exports !== null && exports > 35) drivers.push(pick([`A trade-heavy economy (exports ${fmt(exports, "% of GDP")}) plugged into global demand`, `Deep export linkages (${fmt(exports, "% of GDP")}) supplying hard currency`]));
  if (fdi !== null && fdi > 3) drivers.push(pick([`Healthy foreign investment inflows (${fmt(fdi, "% of GDP")})`, `Capital flowing in from abroad (FDI ${fmt(fdi, "% of GDP")})`]));
  if (perCapita !== null && perCapita >= 25_000) drivers.push(pick([`A ${money(perCapita)} per-capita income base underwriting consumption`, `High GDP per head (${money(perCapita)}) supporting domestic demand`]));
  if (perCapita !== null && perCapita < 5_000 && growth !== null && growth > 2) drivers.push(pick([`Catch-up growth lifting a low ${money(perCapita)} per-capita base`, `Rising output from a ${money(perCapita)} per-person floor`]));
  if (drivers.length === 0) drivers.push(pick(["Domestic demand and steady policy are the main stabilizers", "Internal consumption is carrying the load for now"]));

  const risks: string[] = [];
  if (inflation !== null && inflation > 5) risks.push(pick([`Hot inflation (${fmt(inflation, "%")}) eating into real wages`, `Sticky price pressure (${fmt(inflation, "%")}) keeping rate cuts at bay`]));
  if (growth !== null && growth < 1) risks.push(pick(["Stalling growth lifting recession odds", "Anemic output leaving little buffer against shocks"]));
  if (unemployment !== null && unemployment > 8) risks.push(pick([`Soft labor market (${fmt(unemployment, "%")}) dragging on demand`, `Persistent joblessness (${fmt(unemployment, "%")}) sapping confidence`]));
  if (debt !== null && debt > 90) risks.push(pick([`Heavy public debt (${fmt(debt, "% of GDP")}) crimping fiscal room`, `Elevated debt load (${fmt(debt, "% of GDP")}) raising financing risk`]));
  if (cab !== null && cab < -4) risks.push(pick([`A wide current-account gap (${fmt(cab, "% of GDP")}) leaving reliance on foreign capital`, `External deficit (${fmt(cab, "% of GDP")}) exposing the currency`]));
  if (risks.length === 0) risks.push(pick(["External shocks and tighter global financial conditions", "A turn in the global cycle or commodity prices"]));

  // --- trade & external ---
  const tradeAndExternal = pick([
    `On the external front, exports run ${fmt(exports, "% of GDP")} and the current account sits at ${fmt(cab, "% of GDP")}${fdi !== null ? `, with FDI inflows of ${fmt(fdi, "% of GDP")}` : ""}. ${cab !== null && cab < -3 ? "That deficit means the country leans on foreign financing — a vulnerability if global money tightens." : cab !== null && cab > 2 ? "A surplus here is a cushion, building reserves and supporting the currency." : "The external books look broadly balanced."}`,
    `Trade ties are ${exports !== null && exports > 40 ? "deep" : exports !== null && exports > 20 ? "moderate" : "relatively shallow"} (exports ${fmt(exports, "% of GDP")}), and the current-account balance of ${fmt(cab, "% of GDP")} ${cab !== null && cab < -3 ? "signals dependence on inflows from abroad" : cab !== null && cab > 2 ? "reflects a healthy external surplus" : "is roughly in equilibrium"}.${fdi !== null ? ` Foreign direct investment adds ${fmt(fdi, "% of GDP")}.` : ""}`,
  ]);

  // --- cost of living ---
  const costOfLiving = pick([
    `For everyday wallets, inflation of ${fmt(inflation, "%")} sets the pace at which prices rise, while average income (GDP per capita ${money(perCapita)}) frames purchasing power. ${inflation !== null && inflation > 5 ? "Rising costs are outrunning comfort levels — budgets feel squeezed." : inflation !== null && inflation < 0 ? "Falling prices ease bills but can signal weak demand." : "Cost pressures look manageable for most households."}`,
    `Living costs hinge on ${fmt(inflation, "%")} inflation against roughly ${money(perCapita)} of output per person. ${realRate !== null ? `With real interest near ${fmt(realRate, "%")}, savers ${realRate > 0 ? "are being rewarded" : "are losing ground to prices"}.` : ""} ${inflation !== null && inflation > 6 ? "The squeeze on real incomes is the headline household story." : "Households face a fairly steady price environment."}`,
  ]);

  // --- investment climate ---
  const investmentClimate = pick([
    `For investors, the read is ${outlook === "EXPANSION" ? "constructive" : outlook === "STABLE" ? "cautiously favorable" : outlook === "SLOWDOWN" ? "defensive" : "high-risk"}: a risk index of ${risk}/100, ${fdi !== null ? `FDI of ${fmt(fdi, "% of GDP")},` : ""} and ${realRate !== null ? `real rates near ${fmt(realRate, "%")}` : "an unclear real-rate backdrop"}. ${debt !== null && debt > 90 ? "Fiscal fragility argues for selectivity." : "Fundamentals support measured exposure."}`,
    `Capital allocators face a ${risk >= 60 ? "demanding" : risk >= 40 ? "mixed" : "supportive"} setup — risk scored ${risk}/100${fdi !== null ? `, foreign investment at ${fmt(fdi, "% of GDP")}` : ""}. ${outlook === "STRESS" ? "Capital preservation should trump yield-chasing here." : outlook === "EXPANSION" ? "Growth-linked assets look best positioned." : "A balanced, quality-tilted stance fits the picture."}`,
  ]);

  // --- student advice (varied) ---
  const expansionFields = ["Software & AI Engineering", "Data Science & Analytics", "Renewable Energy & Grid Tech", "Financial Engineering", "Robotics & Automation"];
  const defensiveFields = ["Healthcare & Biotech", "Public Policy & Economics", "Supply Chain & Logistics", "Cybersecurity", "Actuarial & Risk Science"];
  const tradeFields = ["International Trade & Logistics", "Maritime & Port Management", "Foreign Languages & Diplomacy"];
  let recommendedFields = outlook === "EXPANSION" || outlook === "STABLE" ? [...expansionFields] : [...defensiveFields];
  if (exports !== null && exports > 40) recommendedFields = [...new Set([...recommendedFields, ...tradeFields])];
  recommendedFields = recommendedFields.slice(0, 5);

  const studentAdvice = pick([
    `If you're a student in ${name}, the cycle ${outlook === "EXPANSION" || outlook === "STABLE" ? "rewards ambition" : "rewards prudence"}: lean into ${recommendedFields.slice(0, 2).join(" and ")}. ${inflation !== null && inflation > 3 ? `With prices rising ${fmt(inflation, "%")} a year, idle cash quietly loses value — invest in skills and assets instead.` : "Build durable, in-demand skills and start compounding early."}`,
    `For students here, ${outlook === "STRESS" || outlook === "SLOWDOWN" ? `play defense — unemployment near ${fmt(unemployment, "%")} means resilient fields like ${recommendedFields.slice(0, 2).join(" and ")} pay off, and a cash buffer matters.` : `the wind is at your back — internships in ${recommendedFields.slice(0, 2).join(" and ")} should convert into real opportunities.`} Treat remote and cross-border work as a hedge against the local cycle.`,
    `A student in ${name} should map studies to where demand is heading: ${recommendedFields.slice(0, 3).join(", ")}. ${realRate !== null && realRate > 1 ? "Positive real rates make even modest savings grow — start a small portfolio now." : "Prioritize earning power and skills over parking money in low-yield savings."}`,
  ]);

  // --- plain-language: everyday angle, not a mirror of the macro paragraph above ---
  const lifeBit =
    life !== null
      ? pick([
          `Life expectancy runs about ${Math.round(life)} years.`,
          `People here typically live to around ${Math.round(life)}.`,
        ])
      : "";
  const incomeBit =
    perCapita !== null
      ? pick([
          `Typical economic output per person is about ${money(perCapita)} a year.`,
          `The average person accounts for roughly ${money(perCapita)} of GDP.`,
        ])
      : "";
  const plainExplanation = pick([
    `Picture daily life in ${name}: shop receipts ${inflation !== null && inflation > 5 ? "keep climbing" : inflation !== null && inflation < 0 ? "actually shrink a little" : "feel mostly predictable"}, the job market ${unemployment !== null && unemployment > 8 ? "is a grind for many" : unemployment !== null ? "is workable for most who try" : "is hard to read"}, and borrowing ${anchor.value !== null ? `costs roughly ${fmt(anchor.value, "%")} at the bank — so mortgages and cards follow that mood` : "depends on what the central bank decides next"}. ${incomeBit} ${lifeBit} ${outlook === "EXPANSION" ? "Overall, the vibe is upbeat." : outlook === "STABLE" ? "Nothing dramatic — steady as she goes." : outlook === "SLOWDOWN" ? "Worth keeping some savings handy." : "Tighten the belt and avoid big bets."}`,
    `If you lived in ${name}, you'd mostly notice ${inflation !== null && inflation > 4 ? "prices nudging up faster than you'd like" : "prices behaving"}, ${growth !== null && growth < 0 ? "business feeling quieter than last year" : growth !== null && growth > 2.5 ? "plenty of activity on the streets" : "a slow-but-steady rhythm"}, and ${unemployment !== null && unemployment > 8 ? "friends struggling to land work" : "jobs not impossible to find"}. ${lifeBit} ${verdictPlain(outlook, pick)}`,
    `${name} in plain terms: ${outlook === "EXPANSION" ? "momentum is on its side" : outlook === "STABLE" ? "it's muddling through fine" : outlook === "SLOWDOWN" ? "the mood is cautious" : "times feel strained"}. ${pick(["Rent and groceries", "Bills and wages", "What you pay at the store"])} ${inflation !== null && inflation > 4 ? "are stretching budgets" : "aren't the main worry right now"}, and ${pick(["loan rates", "mortgage costs", "credit"])} ${anchor.value !== null ? `hover near ${fmt(anchor.value, "%")}` : "depend on the central bank"}. ${lifeBit}`,
  ]);

  const headWord = pick(
    outlook === "EXPANSION"
      ? ["accelerating", "on the front foot", "firing up"]
      : outlook === "STABLE"
      ? ["holding firm", "steady", "on an even keel"]
      : outlook === "SLOWDOWN"
      ? ["losing steam", "downshifting", "under pressure"]
      : ["in the danger zone", "strained", "on thin ice"]
  );

  const headline =
    perCapita !== null
      ? `${name} — ${headWord}, ${money(perCapita)}/capita, risk ${risk}/100`
      : `${name} — ${headWord}, risk ${risk}/100`;

  return dedupeAnalysis({
    headline,
    outlook,
    riskScore: risk,
    gdpPerCapitaUsd: perCapita,
    economy: tidy(economy),
    drivers: drivers.map(tidy),
    risks: risks.map(tidy),
    tradeAndExternal: tidy(tradeAndExternal),
    costOfLiving: tidy(costOfLiving),
    investmentClimate: tidy(investmentClimate),
    studentAdvice: tidy(studentAdvice),
    recommendedFields,
    plainExplanation: tidy(plainExplanation),
    source: "heuristic",
  });
}

function verdictPlain(
  outlook: Outlook,
  pick: (options: string[]) => string
): string {
  return pick(
    outlook === "EXPANSION"
      ? ["On balance, prospects look bright.", "The big picture feels positive."]
      : outlook === "STABLE"
      ? ["Overall, it's a wait-and-see kind of year.", "Nothing wild — just steady."]
      : outlook === "SLOWDOWN"
      ? ["Keep a cushion — it's a cautious moment.", "Play it safe with big purchases."]
      : ["Protect what you have — stress is real.", "This is a survival-mode phase."]
  );
}

export async function llmAnalysis(
  snap: CountrySnapshot,
  bloc: string,
  rates: PolicyRates,
  variationSalt = 0
): Promise<Analysis> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return heuristicAnalysis(snap, bloc, rates, variationSalt);

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const client = new Anthropic({ apiKey });

  const facts = {
    country: snap.countryName,
    monetaryAuthority: blocAuthority[bloc] ?? blocAuthority.OTHER,
    worldBankLatest: snap.latest,
    federalReserve: { fedFundsRate: rates.fedFunds?.value ?? null, us10yYield: rates.us10y?.value ?? null },
    europeanCentralBank: {
      mainRefinancingRate: rates.ecbMainRefi?.value ?? null,
      depositFacilityRate: rates.ecbDeposit?.value ?? null,
    },
  };

  const asOf = new Date().toISOString();
  const prompt =
    `You are a national macroeconomic analyst writing a fresh Stellar dossier on ${snap.countryName}. ` +
    `Use ONLY the data below (World Bank, U.S. Federal Reserve, European Central Bank).\n\n` +
    `AS-OF: ${asOf} — global conditions move continuously; your conclusion must read as current at this minute, not a recycled template.\n\n` +
    `STYLE RULES — follow strictly:\n` +
    `- Use vivid, varied, original language. NEVER reuse the same sentence stems, metaphors, or phrasing twice within the response or across prior runs.\n` +
    `- Each JSON field must cover a DISTINCT topic — no sentence may appear in more than one field.\n` +
    `- "economy" = macro snapshot (growth, inflation, jobs, GDP per capita in US$, central bank). MUST cite worldBankLatest.gdpPerCapita. Do NOT repeat trade, student, or layman content here.\n` +
    `- "tradeAndExternal" = exports, current account, FDI only. "costOfLiving" = household prices only. "investmentClimate" = investors only.\n` +
    `- "plainExplanation" = everyday words for a non-economist — mention GDP per capita in plain terms; different angle and vocabulary from "economy", no copy-paste.\n` +
    `- Variation token ${variationSalt}: invent wholly new wording — if any phrase could appear in another country's dossier, rewrite it.\n` +
    `- Write differently than you would for any other country — make it feel bespoke to ${snap.countryName}.\n` +
    `- End with a genuine, time-stamped judgment for today — not a generic annual boilerplate.\n` +
    `- Be concrete and cite the numbers.\n\n` +
    `DATA:\n${JSON.stringify(facts, null, 2)}\n\n` +
    `Respond with STRICT JSON (no prose outside it) matching:\n` +
    `{ "headline": string, "outlook": "EXPANSION"|"STABLE"|"SLOWDOWN"|"STRESS", "riskScore": number (0-100), ` +
    `"economy": string (3-4 sentences), "drivers": string[] (2-4), "risks": string[] (2-4), ` +
    `"tradeAndExternal": string (2-3 sentences on trade, current account, FDI), ` +
    `"costOfLiving": string (2-3 sentences on prices and household purchasing power), ` +
    `"investmentClimate": string (2-3 sentences for investors), ` +
    `"studentAdvice": string (3-4 sentences, concrete), "recommendedFields": string[] (3-5 fields of study), ` +
    `"plainExplanation": string (3-5 short sentences in everyday words, no jargon, for someone with no economics education) }`;

  const LLM_TIMEOUT_MS = 22_000;

  try {
    const msg = await Promise.race([
      client.messages.create({
        model,
        max_tokens: 2000,
        temperature: 1,
        messages: [{ role: "user", content: prompt }],
      }),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("anthropic timeout")), LLM_TIMEOUT_MS);
      }),
    ]);
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const jsonStr = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(jsonStr) as Omit<Analysis, "source" | "gdpPerCapitaUsd">;
    return dedupeAnalysis({
      ...parsed,
      gdpPerCapitaUsd: snap.latest.gdpPerCapita,
      source: "anthropic",
    });
  } catch {
    return heuristicAnalysis(snap, bloc, rates, variationSalt);
  }
}
