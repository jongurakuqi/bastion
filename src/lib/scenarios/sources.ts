/**
 * Source records for every displayed scenario value.
 *
 * Historical records were retrieved with web search and fetch on the date in
 * `retrieved`. Each `quote` is the passage the displayed value was read from,
 * copied from the retrieved text, so a reviewer can check the value against it.
 */

export type SourceKind = "peer_reviewed" | "agency" | "design";

export type SourceRecord = {
  id: string;
  /** Authors, or the issuing body. */
  body: string;
  title: string;
  /** Journal, report series or document. */
  venue: string;
  year: number;
  doi?: string;
  url?: string;
  retrieved: string;
  kind: SourceKind;
};

/** A displayed value plus the record it came from. */
export type Sourced<T = number | string> = {
  value: T;
  /** Exactly what the interface prints. */
  display: string;
  sourceId: string;
  /** Lower and upper bound when the literature gives a range. */
  range?: [number, number];
  /** Passage the value was read from. */
  quote?: string;
  /** How a modelling value was derived from sourced figures. */
  derivation?: string;
};

const RETRIEVED = "2026-11-27";

const records: SourceRecord[] = [
  {
    id: "who-ebola-2014",
    body: "WHO Ebola Response Team",
    title: "Ebola Virus Disease in West Africa - The First 9 Months of the Epidemic and Forward Projections",
    venue: "N Engl J Med 2014;371:1481-1495",
    year: 2014,
    doi: "10.1056/NEJMoa1411100",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "svoboda-nejm-2004",
    body: "Svoboda T, Henry B, Shulman L, et al.",
    title: "Public Health Measures to Control the Spread of the Severe Acute Respiratory Syndrome during the Outbreak in Toronto",
    venue: "N Engl J Med 2004",
    year: 2004,
    doi: "10.1056/NEJMoa032111",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "riley-science-2003",
    body: "Riley S, Fraser C, Donnelly CA, et al.",
    title: "Transmission Dynamics of the Etiological Agent of SARS in Hong Kong: Impact of Public Health Interventions",
    venue: "Science 2003;300:1961-1966",
    year: 2003,
    doi: "10.1126/science.1086478",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "donnelly-lancet-2003",
    body: "Donnelly CA, Ghani AC, Leung GM, et al.",
    title: "Epidemiological determinants of spread of causal agent of severe acute respiratory syndrome in Hong Kong",
    venue: "Lancet 2003;361:1761-1766",
    year: 2003,
    doi: "10.1016/S0140-6736(03)13410-1",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "meselson-science-1994",
    body: "Meselson M, Guillemin J, Hugh-Jones M, Langmuir A, Popova I, Shelokov A, Yampolskaya O",
    title: "The Sverdlovsk Anthrax Outbreak of 1979",
    venue: "Science 1994;266:1202-1208",
    year: 1994,
    doi: "10.1126/science.7973702",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "brookmeyer-biostat-2001",
    body: "Brookmeyer R, et al.",
    title: "The statistical analysis of truncated data: application to the Sverdlovsk anthrax outbreak",
    venue: "Biostatistics 2001;2(2):233",
    year: 2001,
    doi: "10.1093/biostatistics/2.2.233",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "eid-2004-lognormal",
    body: "Emerging Infectious Diseases (CDC)",
    title: "Estimating Time and Size of Bioterror Attack",
    venue: "Emerg Infect Dis 2004;10(7)",
    year: 2004,
    url: "https://wwwnc.cdc.gov/eid/article/10/7/03-0632_article",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "fraser-science-2009",
    body: "Fraser C, Donnelly CA, Cauchemez S, et al.",
    title: "Pandemic Potential of a Strain of Influenza A (H1N1): Early Findings",
    venue: "Science 2009;324:1557-1561",
    year: 2009,
    doi: "10.1126/science.1176062",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "lessler-nejm-2009",
    body: "Lessler J, Reich NG, Cummings DAT, et al.",
    title: "Outbreak of 2009 Pandemic Influenza A (H1N1) at a New York City School",
    venue: "N Engl J Med 2009;361:2628-2636",
    year: 2009,
    doi: "10.1056/NEJMoa0906089",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "mmwr-2009-mexico",
    body: "Centers for Disease Control and Prevention",
    title: "Outbreak of Swine-Origin Influenza A (H1N1) Virus Infection - Mexico, March-April 2009",
    venue: "MMWR 2009;58(17)",
    year: 2009,
    url: "https://www.cdc.gov/mmwr/preview/mmwrhtml/mm5817a5.htm",
    retrieved: RETRIEVED,
    kind: "agency",
  },
  {
    id: "mmwr-2009-mexico-update",
    body: "Centers for Disease Control and Prevention",
    title: "Update: Novel Influenza A (H1N1) Virus Infection - Mexico, March-May, 2009",
    venue: "MMWR 2009;58(21)",
    year: 2009,
    url: "https://www.cdc.gov/mmwr/preview/mmwrhtml/mm5821a2.htm",
    retrieved: RETRIEVED,
    kind: "agency",
  },
  {
    id: "mills-nature-2004",
    body: "Mills CE, Robins JM, Lipsitch M",
    title: "Transmissibility of 1918 pandemic influenza",
    venue: "Nature 2004;432:904-906",
    year: 2004,
    doi: "10.1038/nature03063",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "taubenberger-eid-2006",
    body: "Taubenberger JK, Morens DM",
    title: "1918 Influenza: the Mother of All Pandemics",
    venue: "Emerg Infect Dis 2006;12(1)",
    year: 2006,
    url: "https://wwwnc.cdc.gov/eid/article/12/1/05-0979_article",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "humphreys-emph-2018",
    body: "Humphreys M",
    title: "The influenza of 1918: Evolutionary perspectives in a historical context",
    venue: "Evol Med Public Health 2018;2018(1):219-229",
    year: 2018,
    doi: "10.1093/emph/eoy024",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "cereda-epidemics-2021",
    body: "Cereda D, Manica M, Tirani M, et al.",
    title: "The early phase of the COVID-19 epidemic in Lombardy, Italy",
    venue: "Epidemics 2021;37:100528",
    year: 2021,
    doi: "10.1016/j.epidem.2021.100528",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "guzzetta-eurosurv-2020",
    body: "Guzzetta G, Poletti P, Ajelli M, et al.",
    title: "Potential short-term outcome of an uncontrolled COVID-19 epidemic in Lombardy, Italy, February to March 2020",
    venue: "Euro Surveill 2020;25(12):2000293",
    year: 2020,
    doi: "10.2807/1560-7917.ES.2020.25.12.2000293",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "kucharski-lancetid-2020",
    body: "Kucharski AJ, Russell TW, Diamond C, et al.",
    title: "Early dynamics of transmission and control of COVID-19: a mathematical modelling study",
    venue: "Lancet Infect Dis 2020;20(5):553-558",
    year: 2020,
    doi: "10.1016/S1473-3099(20)30144-4",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "poletti-eurosurv-2020",
    body: "Poletti P, Tirani M, Cereda D, et al.",
    title: "Age-specific SARS-CoV-2 infection fatality ratio and associated risk factors, Italy, February to April 2020",
    venue: "Euro Surveill 2020;25(31):2001383",
    year: 2020,
    doi: "10.2807/1560-7917.ES.2020.25.31.2001383",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "tuite-aim-2011",
    body: "Tuite AR, Tien J, Eisenberg M, Earn DJD, Ma J, Fisman DN",
    title: "Cholera Epidemic in Haiti, 2010: Using a Transmission Model to Explain Spatial Spread of Disease and Identify Optimal Control Interventions",
    venue: "Ann Intern Med 2011;154:593-601",
    year: 2011,
    doi: "10.7326/0003-4819-154-9-201105030-00334",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "azman-jinf-2013",
    body: "Azman AS, Rudolph KE, Cummings DAT, Lessler J",
    title: "The incubation period of cholera: A systematic review",
    venue: "J Infect 2013;66(5):432-438",
    year: 2013,
    doi: "10.1016/j.jinf.2012.11.013",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "eid-2011-artibonite",
    body: "Emerging Infectious Diseases (CDC)",
    title: "Rapid Assessment of Cholera-related Deaths, Artibonite Department, Haiti, 2010",
    venue: "Emerg Infect Dis 2011;17(11)",
    year: 2011,
    url: "https://wwwnc.cdc.gov/eid/article/17/11/11-0747_article",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "randremanana-lancetid-2019",
    body: "Randremanana R, et al.",
    title: "Epidemiological characteristics of an urban plague epidemic in Madagascar, August-November, 2017: an outbreak report",
    venue: "Lancet Infect Dis 2019",
    year: 2019,
    doi: "10.1016/S1473-3099(18)30730-8",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "tsuzuki-eurosurv-2017",
    body: "Tsuzuki S, Lee H, Miura F, Chan YH, Jung SM, Akhmetzhanov AR, Nishiura H",
    title: "Dynamics of the pneumonic plague epidemic in Madagascar, August to October 2017",
    venue: "Euro Surveill 2017;22(46):17-00710",
    year: 2017,
    doi: "10.2807/1560-7917.ES.2017.22.46.17-00710",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "gani-eid-2004",
    body: "Gani R, Leach S",
    title: "Epidemiologic Determinants for Modeling Pneumonic Plague Outbreaks",
    venue: "Emerg Infect Dis 2004;10(4):608-614",
    year: 2004,
    doi: "10.3201/eid1004.030509",
    retrieved: RETRIEVED,
    kind: "peer_reviewed",
  },
  {
    id: "bastion-spec-2026",
    body: "BASTION",
    title: "Command Dashboard interface specification (Bastion_Command_Dashboard.pdf). Exercise values are illustrative",
    venue: "Internal design document",
    year: 2026,
    retrieved: RETRIEVED,
    kind: "design",
  },
  {
    id: "bastion-catalog",
    body: "BASTION",
    title: "Generated preparedness drills (src/lib/preparedness/catalog.ts). Illustrative teaching defaults",
    venue: "Source code",
    year: 2026,
    retrieved: RETRIEVED,
    kind: "design",
  },
];

export const SOURCES: Readonly<Record<string, SourceRecord>> = Object.freeze(
  Object.fromEntries(records.map((r) => [r.id, r])),
);

export function sourceById(id: string): SourceRecord | undefined {
  return SOURCES[id];
}

export function sourceLocator(s: SourceRecord): string {
  if (s.doi) return `https://doi.org/${s.doi}`;
  return s.url ?? "";
}

/** Short citation for chips and tooltips: "Meselson M, et al. Science 1994". */
export function shortCitation(s: SourceRecord): string {
  const first = s.body.split(",")[0]!.trim();
  const many = s.body.includes(",");
  return `${first}${many && !first.includes("(") ? " et al." : ""} ${s.venue.split(/[;:]/)[0]!.trim()}`.trim();
}
