/**
 * Curated WHO / GHO–aligned public-health context for Bastion preparedness education.
 *
 * Live GHO OData (https://ghoapi.azureedge.net/api) needs no API key but is awkward
 * for browser CORS and large payloads. This module ships a small static seed derived
 * from publicly reported WHO / GHO indicator themes, with attribution for drill HUDs.
 *
 * Values are approximate teaching snapshots — not live surveillance and not clinical guidance.
 */

export type WhoContextEntry = {
  id: string;
  title: string;
  /** Short WHO-aligned framing. */
  summary: string;
  /** Illustrative global/regional stats for HUD (units in label). */
  stats: { label: string; value: string; year?: string }[];
  /** GHO indicator codes when applicable (for docs / future live fetch). */
  ghoIndicators?: string[];
  sourceUrl: string;
};

export const WHO_CONTEXT: WhoContextEntry[] = [
  {
    id: "covid19",
    title: "COVID-19",
    summary:
      "WHO coordinated the COVID-19 PHEIC response and continues variant monitoring via GISRS-linked networks.",
    stats: [
      { label: "PHEIC declared", value: "30 Jan 2020", year: "2020" },
      { label: "PHEIC ended", value: "5 May 2023", year: "2023" },
    ],
    sourceUrl: "https://www.who.int/emergencies/diseases/novel-coronavirus-2019",
  },
  {
    id: "influenza",
    title: "Influenza",
    summary: "WHO GISRS tracks seasonal and pandemic influenza risk; vaccine composition meetings twice yearly.",
    stats: [
      { label: "GISRS labs (order of)", value: "~150 National Influenza Centres", year: "2020s" },
    ],
    ghoIndicators: ["WHS3_62"],
    sourceUrl: "https://www.who.int/teams/global-influenza-programme",
  },
  {
    id: "measles",
    title: "Measles",
    summary: "Highly contagious; immunization coverage (MCV1/MCV2) is a core GHO / SDG-aligned indicator.",
    stats: [
      { label: "Theme", value: "Vaccine-preventable elimination goals" },
    ],
    ghoIndicators: ["WHS4_100"],
    sourceUrl: "https://www.who.int/teams/immunization-vaccines-and-biologicals/diseases/measles",
  },
  {
    id: "tuberculosis",
    title: "Tuberculosis",
    summary: "WHO End TB Strategy; GHO publishes incidence and mortality estimates by country.",
    stats: [
      { label: "Global theme", value: "Major infectious killer (historical & ongoing)" },
    ],
    ghoIndicators: ["MDG_0000000020", "MDG_0000000017"],
    sourceUrl: "https://www.who.int/teams/global-tuberculosis-programme",
  },
  {
    id: "malaria",
    title: "Malaria",
    summary: "WHO World Malaria Report summarizes cases, deaths, and intervention coverage.",
    stats: [
      { label: "Primary report", value: "World Malaria Report (annual)" },
    ],
    sourceUrl: "https://www.who.int/teams/global-malaria-programme",
  },
  {
    id: "cholera",
    title: "Cholera",
    summary: "WHO Global Task Force on Cholera Control; WASH and OCV stockpile framing.",
    stats: [
      { label: "Control framing", value: "Ending cholera by 2030 roadmap" },
    ],
    sourceUrl: "https://www.who.int/teams/control-of-neglected-tropical-diseases/cholera",
  },
  {
    id: "ebola",
    title: "Ebola virus disease",
    summary: "Natural outbreak response guidance; contact tracing and IPC — civilian health-system drills.",
    stats: [
      { label: "Notable epidemic", value: "West Africa 2014–2016" },
    ],
    sourceUrl: "https://www.who.int/health-topics/ebola",
  },
  {
    id: "polio",
    title: "Poliomyelitis",
    summary: "Global Polio Eradication Initiative (GPEI) led with WHO partnership.",
    stats: [
      { label: "Status theme", value: "Near-eradication / remaining endemic foci" },
    ],
    sourceUrl: "https://www.who.int/health-topics/poliomyelitis",
  },
  {
    id: "yellow_fever",
    title: "Yellow fever",
    summary: "EYE strategy and ICG emergency vaccine stockpile for outbreak response.",
    stats: [{ label: "Strategy", value: "Eliminate Yellow Fever Epidemics (EYE)" }],
    sourceUrl: "https://www.who.int/teams/immunization-vaccines-and-biologicals/diseases/yellow-fever",
  },
  {
    id: "dengue",
    title: "Dengue",
    summary: "WHO dengue control guidance; expanding Aedes range under climate pressure.",
    stats: [{ label: "Theme", value: "Vector control + clinical surge readiness" }],
    sourceUrl: "https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue",
  },
  {
    id: "hospital_beds",
    title: "Hospital bed density (GHO theme)",
    summary:
      "GHO publishes hospital beds per 10 000 population — useful for surge capacity context next to map hospitals.",
    stats: [
      { label: "Indicator family", value: "Hospital beds (per 10 000 population)" },
    ],
    ghoIndicators: ["WHS6_102"],
    sourceUrl: "https://www.who.int/data/gho",
  },
];

export function getWhoContext(id: string | undefined): WhoContextEntry | undefined {
  if (!id) return undefined;
  return WHO_CONTEXT.find((w) => w.id === id);
}

export const WHO_ATTRIBUTION =
  "Context themes curated from WHO / Global Health Observatory public materials. Not live GHO feeds; teaching snapshots only. API: https://ghoapi.azureedge.net/api";
