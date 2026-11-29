/**
 * Historical scenarios. Every displayed value carries a source record and the
 * passage it was read from (see sources.ts). Difficulty, play time and card copy
 * are game design, not historical claims. Place coordinates only position markers.
 *
 * A historical scenario is a starting condition, not a replay.
 */

import type { ScenarioMeta, Tile } from "./meta";
import type { Sourced } from "./sources";

const HISTORICAL_NOTE =
  "A starting condition drawn from the published record, not a replay. Once you act, the run diverges from history.";

function v<T extends number | string>(
  value: T,
  display: string,
  sourceId: string,
  quote: string,
  extra: Partial<Pick<Sourced<T>, "range" | "derivation">> = {},
): Sourced<T> {
  return { value, display, sourceId, quote, ...extra };
}

function tile(key: string, label: string, value: Sourced): Tile {
  return { key, label, value };
}

const sarsToronto: ScenarioMeta = {
  id: "sars-toronto-2003",
  version: 1,
  kind: "authored",
  title: "SARS in Toronto",
  year: v(2003, "2003", "svoboda-nejm-2004", "Toronto was the site of North America's largest outbreak of the severe acute respiratory syndrome (SARS)."),
  placeLabel: v("Toronto, Canada", "Toronto, Canada", "svoboda-nejm-2004", "In Toronto, 225 residents met the case definition of SARS"),
  places: [
    { name: "Toronto", lat: 43.65, lng: -79.38 },
    { name: "Hong Kong", lat: 22.32, lng: 114.17 },
  ],
  region: "americas",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "SARS" },
  difficulty: "hard",
  playMinutes: [15, 15],
  featured: true,
  routes: [{ from: 1, to: 0, sourceId: "svoboda-nejm-2004" }],
  summary: "Hospital-amplified spread. Protect health workers while tracing every contact chain.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R0", v(2.7, "2.7", "riley-science-2003", "We estimate the initial value of the reproduction number, R0 XSS, in Hong Kong to have been 2.7 [95% CI: 2.2-3.7].", { range: [2.2, 3.7] })),
    tile("incubation", "Incubation", v(6.4, "6.4 d", "donnelly-lancet-2003", "The mean incubation period of the disease is estimated to be 6.4 days (95% CI 5.2-7.7).")),
    tile("infectious", "Infectious", v(4, "3-5 d", "donnelly-lancet-2003", "The mean time from onset of clinical symptoms to admission to hospital varied between 3 and 5 days.", { range: [3, 5] })),
    tile("fatality", "Fatality", v(0.169, "16.9%", "svoboda-nejm-2004", "Of the 225 patients with SARS among Toronto residents, 187 patients recovered (83.1 percent) and 38 (16.9 percent) died from SARS.")),
  ],
  model: {
    kind: "seir",
    r0: v(2.7, "2.7", "riley-science-2003", "Excluding SSEs, we estimate 2.7 secondary infections were generated per case on average at the start of the epidemic"),
    latentDays: v(6.4, "6.4 d", "donnelly-lancet-2003", "mean incubation period ... 6.4 days"),
    infectiousDays: v(4, "4 d", "donnelly-lancet-2003", "onset of clinical symptoms to admission to hospital varied between 3 and 5 days", {
      derivation: "Community infectious window taken as onset to admission; the model uses the midpoint, 4 days.",
    }),
  },
  durationDays: 60,
};

const ebolaWestAfrica: ScenarioMeta = {
  id: "ebola-west-africa-2014",
  version: 1,
  kind: "authored",
  title: "West Africa Ebola",
  year: v(2014, "2014", "who-ebola-2014", "the World Health Organization (WHO) was officially notified of the rapidly evolving EVD outbreak on March 23, 2014."),
  placeLabel: v("Guinea · Liberia · Sierra Leone", "Guinea · Liberia · Sierra Leone", "who-ebola-2014", "the three most-affected countries - Guinea, Liberia, and Sierra Leone"),
  places: [
    { name: "Guinea", lat: 8.56, lng: -10.13 },
    { name: "Kailahun, Sierra Leone", lat: 8.28, lng: -10.57 },
    { name: "Lofa, Liberia", lat: 8.42, lng: -9.75 },
  ],
  region: "africa",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "Ebola virus disease", profileId: "ebola" },
  difficulty: "expert",
  playMinutes: [25, 25],
  featured: true,
  routes: [
    { from: 0, to: 1, sourceId: "who-ebola-2014" },
    { from: 0, to: 2, sourceId: "who-ebola-2014" },
  ],
  summary: "Cross-border spread with scarce beds. Balance safe burials, isolation and community trust.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R0", v(1.83, "1.7-2.0", "who-ebola-2014", "the estimated basic reproduction numbers (R0) are 1.71 (95% CI, 1.44 to 2.01) for Guinea, 1.83 (95% CI, 1.72 to 1.94) for Liberia, and 2.02 (95% CI, 1.79 to 2.26) for Sierra Leone", { range: [1.71, 2.02] })),
    tile("incubation", "Incubation", v(11.4, "11.4 d", "who-ebola-2014", "The mean incubation period was 11.4 days.")),
    tile("infectious", "Infectious", v(5, "5.0 d", "who-ebola-2014", "The mean time from the onset of symptoms to hospitalization, a measure of the period of infectiousness in the community, was 5.0±4.7 days.")),
    tile("fatality", "Fatality", v(0.708, "70.8%", "who-ebola-2014", "by September 14, a total of 70.8% (95% confidence interval [CI], 68.6 to 72.8) of case patients with definitive outcomes have died")),
  ],
  model: {
    kind: "seir",
    r0: v(1.83, "1.83", "who-ebola-2014", "1.83 (95% CI, 1.72 to 1.94) for Liberia", {
      derivation: "The model uses 1.83, the middle of the three country estimates.",
    }),
    latentDays: v(11.4, "11.4 d", "who-ebola-2014", "The mean incubation period was 11.4 days."),
    infectiousDays: v(5, "5.0 d", "who-ebola-2014", "a measure of the period of infectiousness in the community, was 5.0±4.7 days"),
  },
  durationDays: 120,
};

/**
 * Responder-side only: a common exposure, the published case series and an
 * incubation distribution. Nothing about the agent, quantities, release or dispersion.
 */
const sverdlovsk: ScenarioMeta = {
  id: "sverdlovsk-anthrax-1979",
  version: 1,
  kind: "authored",
  title: "Sverdlovsk Anthrax Outbreak",
  year: v(1979, "1979", "meselson-science-1994", "In April and May 1979, an unusual anthrax epidemic occurred in Sverdlovsk, Union of Soviet Socialist Republics."),
  placeLabel: v("Sverdlovsk, USSR", "Sverdlovsk, USSR", "meselson-science-1994", "an unusual anthrax epidemic occurred in Sverdlovsk, Union of Soviet Socialist Republics."),
  places: [{ name: "Sverdlovsk", lat: 56.84, lng: 60.6 }],
  region: "europe",
  category: "historical",
  verification: "confirmed",
  transmission: "point_exposure",
  pathogen: { name: "Anthrax", profileId: "anthrax" },
  difficulty: "hard",
  playMinutes: [12, 12],
  featured: true,
  routes: [],
  summary: "A fixed exposed group, no onward spread. Find the exposure window and treat in time.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("exposed", "Exposed", v("fixed", "Fixed", "brookmeyer-biostat-2001", "The data available for analysis from this common source epidemic are the incubation periods of reported deaths.")),
    tile("incubation", "Incubation", v(11, "11 d", "brookmeyer-biostat-2001", "Assuming a lognormal model for the incubation period distribution, the median and mean incubation periods were estimated to be 11.0 and 14.2 days respectively.")),
    tile("cases", "Cases", v(77, "77", "meselson-science-1994", "Table 1 presents information on 66 patients who died and 11 who survived. ... Overall, 55 of the 77 tabulated patients are men")),
    tile("deaths", "Deaths", v(66, "66", "meselson-science-1994", "Table 1 presents information on 66 patients who died and 11 who survived.")),
  ],
  model: {
    kind: "onset",
    medianDays: v(11, "11.0 d", "brookmeyer-biostat-2001", "the median and mean incubation periods were estimated to be 11.0 and 14.2 days respectively"),
    dispersion: v(2.04, "2.04", "eid-2004-lognormal", "lognormal distribution with a median of 11 days and a dispersion of 2.04 days. This is the distribution fit to the data from the anthrax outbreak in Swerdlovsk."),
    cases: v(77, "77", "meselson-science-1994", "66 patients who died and 11 who survived"),
  },
  durationDays: 49,
};

const h1n1Mexico: ScenarioMeta = {
  id: "h1n1-mexico-2009",
  version: 1,
  kind: "authored",
  title: "H1N1 Emergence",
  year: v(2009, "2009", "mmwr-2009-mexico", "In March and early April 2009, Mexico experienced outbreaks of respiratory illness and increased reports of patients with influenza-like illness (ILI) in several areas of the country."),
  placeLabel: v("Mexico City, Mexico", "Mexico City, Mexico", "mmwr-2009-mexico-update", "As of May 29, Distrito Federal (Mexico City) had the highest number of laboratory-confirmed novel influenza A (H1N1) cases"),
  places: [{ name: "Mexico City", lat: 19.43, lng: -99.13 }],
  region: "americas",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "Influenza A (H1N1) 2009", profileId: "influenza_pandemic" },
  difficulty: "medium",
  playMinutes: [12, 12],
  featured: true,
  routes: [],
  summary: "A novel strain rides the air network. Decide early on schools and travel.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R0", v(1.5, "1.4-1.6", "fraser-science-2009", "Three different epidemiological analyses gave basic reproduction number (R0) estimates in the range of 1.4 to 1.6", { range: [1.4, 1.6] })),
    tile("incubation", "Incubation", v(1.4, "1.4 d", "lessler-nejm-2009", "The estimated median incubation period for confirmed 2009 H1N1 influenza was 1.4 days (95% confidence interval [CI], 1.0 to 1.8)")),
    tile("generation", "Generation", v(1.91, "1.9 d", "fraser-science-2009", "the mean generation time, Tg (1.91 days; 95% CI: 1.30 to 2.71 days)")),
    tile("fatality", "Fatality", v(0.004, "0.4%", "fraser-science-2009", "giving an estimated case fatality ratio (CFR) of 0.4% (range: 0.3 to 1.8%)", { range: [0.003, 0.018] })),
  ],
  model: {
    kind: "seir",
    r0: v(1.5, "1.5", "fraser-science-2009", "estimates in the range of 1.4 to 1.6", { derivation: "Midpoint of the published range." }),
    latentDays: v(1.91 / 3, "0.64 d", "fraser-science-2009", "fL | 1/3 | Assumed | Fraction of the generation time that is latent (uninfectious)", {
      derivation: "Latent period = one third of the 1.91-day generation time, as assumed in the cited analysis.",
    }),
    infectiousDays: v((1.91 * 2) / 3, "1.27 d", "fraser-science-2009", "the mean generation time, Tg (1.91 days; 95% CI: 1.30 to 2.71 days)", {
      derivation: "Infectious period = the remaining two thirds of the generation time.",
    }),
  },
  durationDays: 90,
};

const influenza1918: ScenarioMeta = {
  id: "influenza-1918-autumn",
  version: 1,
  kind: "authored",
  title: "1918 Influenza, Autumn Wave",
  year: v(1918, "1918", "humphreys-emph-2018", "That second wave appeared at several locations spontaneously at the end of August 1918."),
  placeLabel: v("Brest · Boston · Freetown", "Brest · Boston · Freetown", "humphreys-emph-2018", "Thousands of miles apart, men in Freetown, Sierra Leone; Brest, France; and Boston, Massachusetts fell ill with a fever that ended in death for many."),
  places: [
    { name: "Brest", lat: 48.39, lng: -4.49 },
    { name: "Boston", lat: 42.36, lng: -71.06 },
    { name: "Freetown", lat: 8.48, lng: -13.23 },
  ],
  region: "europe",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "Influenza A (H1N1) 1918", profileId: "influenza_pandemic" },
  difficulty: "expert",
  playMinutes: [20, 20],
  featured: true,
  routes: [],
  summary: "The deadly wave surfaces in three Atlantic ports at once. Wartime limits every lever.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R", v(2.5, "2-3", "mills-nature-2004", "We estimate that R for 1918 pandemic influenza was approximately 2-3", { range: [2, 3] })),
    tile("latent", "Latent", v(1.9, "1.9 d", "mills-nature-2004", "giving mean latent and infectious periods of 1.9 days and 4.1 days, respectively.")),
    tile("infectious", "Infectious", v(4.1, "4.1 d", "mills-nature-2004", "giving mean latent and infectious periods of 1.9 days and 4.1 days, respectively.")),
    tile("fatality", "Fatality", v(0.025, ">2.5%", "taubenberger-eid-2006", "Case-fatality rates were >2.5%, compared to <0.1% in other influenza pandemics")),
  ],
  model: {
    kind: "seir",
    r0: v(2.5, "2.5", "mills-nature-2004", "R for 1918 pandemic influenza was approximately 2-3", { derivation: "Midpoint of the published range." }),
    latentDays: v(1.9, "1.9 d", "mills-nature-2004", "mean latent and infectious periods of 1.9 days and 4.1 days"),
    infectiousDays: v(4.1, "4.1 d", "mills-nature-2004", "mean latent and infectious periods of 1.9 days and 4.1 days"),
  },
  durationDays: 90,
};

const covidLombardy: ScenarioMeta = {
  id: "covid-lombardy-2020",
  version: 1,
  kind: "authored",
  title: "COVID-19 in Lombardy",
  year: v(2020, "2020", "cereda-epidemics-2021", "In the night of February 20, 2020, the first epidemic of the novel coronavirus disease (COVID-19) outside Asia was uncovered by the identification of its first patient in Lombardy region, Italy."),
  placeLabel: v("Lombardy, Italy", "Lombardy, Italy", "cereda-epidemics-2021", "the identification of its first patient in Lombardy region, Italy."),
  places: [{ name: "Lombardy", lat: 45.47, lng: 9.19 }],
  region: "europe",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "COVID-19", profileId: "covid19" },
  difficulty: "expert",
  playMinutes: [20, 20],
  featured: true,
  routes: [],
  summary: "Silent spread before detection, then overwhelmed hospitals. Every day of delay counts.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R0", v(3.1, "3.1", "guzzetta-eurosurv-2020", "R0 was sampled from the posterior distribution estimated for Lombardy: mean: 3.1, 95% credible interval (CrI): 2.9-3.2", { range: [2.9, 3.2] })),
    tile("incubation", "Incubation", v(5.2, "5.2 d", "kucharski-lancetid-2020", "The incubation period was assumed to be Erlang distributed with mean 5.2 days")),
    tile("infectious", "Infectious", v(2.9, "2.9 d", "kucharski-lancetid-2020", "delay from onset to isolation was assumed to be Erlang distributed with mean 2.9 days (2.1).")),
    tile("fatality", "IFR under 70", v(0.0043, "0.43%", "poletti-eurosurv-2020", "Infection fatality ratio was 0.43% (95% confidence interval (CI): 0.21-0.79) for individuals younger than 70 years and 10.5% (95% CI: 8.0-13.6) for older individuals.")),
  ],
  model: {
    kind: "seir",
    r0: v(3.1, "3.1", "guzzetta-eurosurv-2020", "mean: 3.1, 95% credible interval (CrI): 2.9-3.2"),
    latentDays: v(5.2, "5.2 d", "kucharski-lancetid-2020", "incubation period was assumed to be Erlang distributed with mean 5.2 days", {
      derivation: "In the cited SEIR model people become infectious at symptom onset, so incubation is used as the latent period.",
    }),
    infectiousDays: v(2.9, "2.9 d", "kucharski-lancetid-2020", "delay from onset to isolation ... mean 2.9 days", {
      derivation: "In the cited model isolation ends infectiousness, so onset to isolation is used as the infectious period.",
    }),
  },
  durationDays: 90,
};

const choleraHaiti: ScenarioMeta = {
  id: "cholera-haiti-2010",
  version: 1,
  kind: "authored",
  title: "Cholera in Haiti",
  year: v(2010, "2010", "eid-2011-artibonite", "On October 21, 2010, an outbreak of acute watery diarrhea in Artibonite and Centre Departments, Haiti, a country with no history of epidemic cholera, was confirmed as cholera"),
  placeLabel: v("Artibonite, Haiti", "Artibonite, Haiti", "eid-2011-artibonite", "an outbreak of acute watery diarrhea in Artibonite and Centre Departments, Haiti"),
  places: [{ name: "Artibonite", lat: 19.15, lng: -72.55 }],
  region: "americas",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "Cholera", profileId: "cholera" },
  difficulty: "hard",
  playMinutes: [15, 15],
  featured: true,
  routes: [],
  summary: "Waterborne spread in a country with no history of epidemic cholera. Clean water and fast rehydration decide the outcome.",
  briefingNote: `${HISTORICAL_NOTE} The baseline treats spread as one fully mixed population; the cited model also carries a water compartment.`,
  tiles: [
    tile("r0", "R0", v(2.78, "2.1-2.8", "tuite-aim-2011", "The best-fit estimate for R0 for cholera was approximately 2.78 (plausible range, 2.06 to 2.78)", { range: [2.06, 2.78] })),
    tile("incubation", "Incubation", v(1.4, "1.4 d", "azman-jinf-2013", "We estimate the median incubation period of toxigenic cholera to be 1.4 days (95% CI, 1.3-1.6).")),
    tile("infectious", "Infectious", v(2.913, "2.9 d", "tuite-aim-2011", "Mean duration of infectiousness (days) 2.376 to 3.013 2.913", { range: [2.376, 3.013] })),
    tile("fatality", "Fatality", v(0.02, "~2%", "tuite-aim-2011", "case fatality rates in both community and hospital settings have been approximately 2%")),
  ],
  model: {
    kind: "seir",
    r0: v(2.78, "2.78", "tuite-aim-2011", "The best-fit estimate for R0 for cholera was approximately 2.78"),
    latentDays: v(1.4, "1.4 d", "azman-jinf-2013", "median incubation period of toxigenic cholera to be 1.4 days", {
      derivation: "Median incubation used as the latent period.",
    }),
    infectiousDays: v(2.913, "2.9 d", "tuite-aim-2011", "Mean duration of infectiousness (days) 2.376 to 3.013 2.913"),
  },
  durationDays: 120,
};

const plagueMadagascar: ScenarioMeta = {
  id: "plague-madagascar-2017",
  version: 1,
  kind: "authored",
  title: "Pneumonic Plague, Madagascar",
  year: v(2017, "2017", "randremanana-lancetid-2019", "In 2017, a pneumonic plague epidemic of unusual size occurred."),
  placeLabel: v("Antananarivo · Toamasina", "Antananarivo · Toamasina", "randremanana-lancetid-2019", "351 (84%) of 418 confirmed or probable pneumonic plague cases were concentrated in Antananarivo, the capital city, and Toamasina, the main seaport."),
  places: [
    { name: "Antananarivo", lat: -18.88, lng: 47.51 },
    { name: "Toamasina", lat: -18.15, lng: 49.4 },
  ],
  region: "africa",
  category: "historical",
  verification: "confirmed",
  transmission: "contagious",
  pathogen: { name: "Plague", profileId: "plague" },
  difficulty: "hard",
  playMinutes: [15, 15],
  featured: true,
  routes: [],
  summary: "Urban pneumonic plague with fast onset. Trace contacts and deliver antibiotics within hours.",
  briefingNote: HISTORICAL_NOTE,
  tiles: [
    tile("r0", "R0", v(1.73, "1.73", "tsuzuki-eurosurv-2017", "R0 was estimated at 1.73 (95% confidence interval (CI): 1.55-1.95).", { range: [1.55, 1.95] })),
    tile("latent", "Latent", v(4.3, "4.3 d", "gani-eid-2004", "the latent and infectious periods can be approximated by using lognormal distributions with means (SD) of 4.3 (1.8) and 2.5 (1.2) days.")),
    tile("infectious", "Infectious", v(2.5, "2.5 d", "gani-eid-2004", "the latent and infectious periods can be approximated by using lognormal distributions with means (SD) of 4.3 (1.8) and 2.5 (1.2) days.")),
    tile("fatality", "Fatality", v(0.055, "5.5%", "tsuzuki-eurosurv-2017", "The case fatality risk was estimated as 5.5%.")),
  ],
  model: {
    kind: "seir",
    r0: v(1.73, "1.73", "tsuzuki-eurosurv-2017", "R0 was estimated at 1.73"),
    latentDays: v(4.3, "4.3 d", "gani-eid-2004", "means (SD) of 4.3 (1.8) and 2.5 (1.2) days"),
    infectiousDays: v(2.5, "2.5 d", "gani-eid-2004", "means (SD) of 4.3 (1.8) and 2.5 (1.2) days"),
  },
  durationDays: 90,
};

/** Order matches the specification's Featured grid. */
export const HISTORICAL_SCENARIOS: readonly ScenarioMeta[] = [
  sarsToronto,
  ebolaWestAfrica,
  sverdlovsk,
  h1n1Mexico,
  influenza1918,
  covidLombardy,
  choleraHaiti,
  plagueMadagascar,
];

/** Researched but not shipped, with the reason. Listed in the report and the docs. */
export const HISTORICAL_LEFT_OUT: readonly { title: string; reason: string }[] = [
  {
    title: "Measles in Samoa (2019)",
    reason:
      "Case and death counts, incubation and infectious period are sourced, but the baseline projection needs the share of the population susceptible at the start. No published estimate was retrieved; the 31% first-dose coverage figure is for one-year-olds, not the whole population, so it cannot stand in for it.",
  },
];
