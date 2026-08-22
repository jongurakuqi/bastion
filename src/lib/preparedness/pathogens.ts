/**
 * Educational pathogen / disease catalog for civilian preparedness SEIR drills.
 *
 * Parameters are ballpark public-literature ranges for teaching only — not clinical
 * guidance, not operational forecasting, and not for weaponization or attack planning.
 * Smallpox and anthrax appear solely as historical / naturally occurring disease
 * profiles with public epi parameters (eradicated or zoonotic/environmental exposure).
 */

export type PathogenCategory =
  | "respiratory"
  | "vaccine_preventable"
  | "hemorrhagic"
  | "enteric"
  | "mycobacterial"
  | "vector_borne"
  | "historical";

export type PathogenProfile = {
  id: string;
  name: string;
  category: PathogenCategory;
  /** One-line civilian education blurb. */
  description: string;
  /** Approximate basic reproduction number range (public literature). */
  r0Range: [number, number];
  /** Case fatality ratio ballpark (fraction, public literature / historical). */
  cfrBallpark: number;
  /** SEIR-ish educational defaults mapped into the sim. */
  seir: {
    beta: number;
    sigma: number;
    gamma: number;
    ifr: number;
  };
  eraNote: string;
  /** WHO / GHO-aligned context key when available. */
  whoContextId?: string;
};

export const PATHOGENS: PathogenProfile[] = [
  {
    id: "covid19",
    name: "COVID-19 (SARS-CoV-2)",
    category: "respiratory",
    description:
      "Coronavirus respiratory disease; pandemic 2019– present variants. Educational SEIR for surge & policy drills.",
    r0Range: [1.5, 5],
    cfrBallpark: 0.005,
    seir: { beta: 0.45, sigma: 0.25, gamma: 0.14, ifr: 0.004 },
    eraNote: "Contemporary pandemic — WHO PHEIC 2020–2023",
    whoContextId: "covid19",
  },
  {
    id: "influenza_seasonal",
    name: "Seasonal influenza",
    category: "respiratory",
    description: "Annual flu circulation; familiar NPI and vaccine-campaign teaching case.",
    r0Range: [1.1, 1.8],
    cfrBallpark: 0.001,
    seir: { beta: 0.32, sigma: 0.4, gamma: 0.25, ifr: 0.001 },
    eraNote: "Recurring seasonal — WHO GISRS surveillance",
    whoContextId: "influenza",
  },
  {
    id: "influenza_pandemic",
    name: "Pandemic influenza (illustrative)",
    category: "respiratory",
    description:
      "Generic high-transmissibility flu wave for hospital surge practice (not a specific strain design).",
    r0Range: [1.5, 2.5],
    cfrBallpark: 0.01,
    seir: { beta: 0.5, sigma: 0.35, gamma: 0.2, ifr: 0.01 },
    eraNote: "Historical pandemics (1918, 1957, 1968, 2009) as teaching analogues",
    whoContextId: "influenza",
  },
  {
    id: "measles",
    name: "Measles",
    category: "vaccine_preventable",
    description: "Highly contagious vaccine-preventable disease; illustrates coverage gaps.",
    r0Range: [12, 18],
    cfrBallpark: 0.002,
    seir: { beta: 1.2, sigma: 0.12, gamma: 0.14, ifr: 0.002 },
    eraNote: "Ongoing endemic risk where immunization lags — WHO measles elimination goals",
    whoContextId: "measles",
  },
  {
    id: "pertussis",
    name: "Pertussis (whooping cough)",
    category: "vaccine_preventable",
    description: "Bacterial respiratory infection; childhood immunization and booster messaging.",
    r0Range: [5, 17],
    cfrBallpark: 0.004,
    seir: { beta: 0.7, sigma: 0.1, gamma: 0.08, ifr: 0.004 },
    eraNote: "Vaccine-era endemic cycles",
  },
  {
    id: "polio",
    name: "Poliomyelitis",
    category: "vaccine_preventable",
    description: "Enterovirus with paralysis risk; eradication / OPV-IPV campaign education.",
    r0Range: [5, 7],
    cfrBallpark: 0.05,
    seir: { beta: 0.55, sigma: 0.1, gamma: 0.1, ifr: 0.02 },
    eraNote: "Near-eradication; WHO Global Polio Eradication Initiative",
    whoContextId: "polio",
  },
  {
    id: "ebola",
    name: "Ebola virus disease",
    category: "hemorrhagic",
    description:
      "Filovirus outbreaks with high CFR; contact-tracing and isolation logistics drills (natural outbreaks).",
    r0Range: [1.5, 2.5],
    cfrBallpark: 0.5,
    seir: { beta: 0.35, sigma: 0.12, gamma: 0.1, ifr: 0.4 },
    eraNote: "Natural zoonotic spillover outbreaks (e.g. West Africa 2014–16)",
    whoContextId: "ebola",
  },
  {
    id: "marburg",
    name: "Marburg virus disease",
    category: "hemorrhagic",
    description: "Related filovirus; rare natural outbreaks — hospital IPC teaching case.",
    r0Range: [1.2, 1.8],
    cfrBallpark: 0.5,
    seir: { beta: 0.28, sigma: 0.12, gamma: 0.1, ifr: 0.45 },
    eraNote: "Sporadic natural outbreaks — WHO outbreak news historical",
  },
  {
    id: "cholera",
    name: "Cholera",
    category: "enteric",
    description: "Waterborne Vibrio; WASH, ORS, and oral vaccine campaign logistics.",
    r0Range: [1.5, 4],
    cfrBallpark: 0.01,
    seir: { beta: 0.4, sigma: 0.5, gamma: 0.3, ifr: 0.01 },
    eraNote: "Endemic / epidemic in fragile WASH settings — WHO Global Task Force",
    whoContextId: "cholera",
  },
  {
    id: "typhoid",
    name: "Typhoid fever",
    category: "enteric",
    description: "Salmonella Typhi; sanitation and conjugate vaccine education.",
    r0Range: [1.5, 3],
    cfrBallpark: 0.01,
    seir: { beta: 0.3, sigma: 0.14, gamma: 0.08, ifr: 0.01 },
    eraNote: "Endemic burden in many LMICs — WHO estimates",
  },
  {
    id: "tuberculosis",
    name: "Tuberculosis",
    category: "mycobacterial",
    description: "Chronic airborne mycobacterial disease; long-horizon care & drug-supply drills.",
    r0Range: [0.5, 2],
    cfrBallpark: 0.15,
    seir: { beta: 0.18, sigma: 0.02, gamma: 0.01, ifr: 0.12 },
    eraNote: "Ongoing global epidemic — WHO End TB Strategy",
    whoContextId: "tuberculosis",
  },
  {
    id: "meningococcal",
    name: "Meningococcal disease",
    category: "vaccine_preventable",
    description: "Neisseria meningitis outbreaks; mass vaccination campaign teaching case.",
    r0Range: [1.2, 1.5],
    cfrBallpark: 0.1,
    seir: { beta: 0.25, sigma: 0.25, gamma: 0.2, ifr: 0.08 },
    eraNote: "Meningitis belt & sporadic outbreaks — WHO",
  },
  {
    id: "yellow_fever",
    name: "Yellow fever",
    category: "vector_borne",
    description: "Mosquito-borne flavivirus; vaccine stockpile and travel-health education.",
    r0Range: [1.5, 5],
    cfrBallpark: 0.2,
    seir: { beta: 0.4, sigma: 0.2, gamma: 0.14, ifr: 0.15 },
    eraNote: "Endemic tropics — WHO Eliminate Yellow Fever Epidemics (EYE)",
    whoContextId: "yellow_fever",
  },
  {
    id: "dengue",
    name: "Dengue",
    category: "vector_borne",
    description: "Aedes-borne viral disease; vector control and surge bed teaching case.",
    r0Range: [1.5, 4],
    cfrBallpark: 0.01,
    seir: { beta: 0.38, sigma: 0.2, gamma: 0.14, ifr: 0.005 },
    eraNote: "Expanding geographic range — WHO dengue control",
    whoContextId: "dengue",
  },
  {
    id: "malaria",
    name: "Malaria",
    category: "vector_borne",
    description: "Plasmodium parasite; bednets, diagnostics, and treatment logistics education.",
    r0Range: [1, 3],
    cfrBallpark: 0.003,
    seir: { beta: 0.22, sigma: 0.08, gamma: 0.05, ifr: 0.003 },
    eraNote: "Major global burden — WHO World Malaria Report",
    whoContextId: "malaria",
  },
  {
    id: "mpox",
    name: "Mpox",
    category: "respiratory",
    description: "Orthopoxvirus; contact-focused containment and vaccination equity drills.",
    r0Range: [1.1, 2.5],
    cfrBallpark: 0.001,
    seir: { beta: 0.28, sigma: 0.12, gamma: 0.08, ifr: 0.001 },
    eraNote: "2022 multi-country outbreak — WHO PHEIC",
  },
  {
    id: "rsv",
    name: "RSV (respiratory syncytial virus)",
    category: "respiratory",
    description: "Pediatric / elderly respiratory burden; winter surge bed planning.",
    r0Range: [1.5, 3],
    cfrBallpark: 0.002,
    seir: { beta: 0.4, sigma: 0.25, gamma: 0.18, ifr: 0.002 },
    eraNote: "Seasonal pediatric hospitalizations",
  },
  {
    id: "smallpox",
    name: "Smallpox (historical)",
    category: "historical",
    description:
      "Eradicated orthopoxvirus — historical SEIR parameters only for eradication-era education. Not an active threat scenario.",
    r0Range: [3.5, 6],
    cfrBallpark: 0.3,
    seir: { beta: 0.55, sigma: 0.1, gamma: 0.08, ifr: 0.3 },
    eraNote: "Eradicated 1980 (WHO) — historical profile only",
  },
  {
    id: "anthrax",
    name: "Anthrax (natural / zoonotic)",
    category: "historical",
    description:
      "Bacillus anthracis as a natural zoonosis (livestock / environmental exposure). Educational epi parameters only — no dissemination or production content.",
    r0Range: [0, 0.1],
    cfrBallpark: 0.2,
    seir: { beta: 0.02, sigma: 0.2, gamma: 0.1, ifr: 0.2 },
    eraNote: "Natural zoonotic / environmental cases — WHO zoonoses materials",
  },
  {
    id: "plague",
    name: "Plague (Yersinia pestis)",
    category: "historical",
    description:
      "Historical and endemic natural plague (bubonic/pneumonic forms in nature). Public epi teaching parameters only.",
    r0Range: [0.5, 3],
    cfrBallpark: 0.1,
    seir: { beta: 0.3, sigma: 0.2, gamma: 0.15, ifr: 0.1 },
    eraNote: "Natural foci persist; medieval pandemics as history — WHO plague pages",
  },
];

export const DEFAULT_PATHOGEN_ID = "covid19";

export function getPathogen(id: string): PathogenProfile | undefined {
  return PATHOGENS.find((p) => p.id === id);
}

export function applyPathogenToScenario<T extends { beta: number; sigma: number; gamma: number; ifr: number }>(
  scenario: T,
  pathogen: PathogenProfile
): T {
  return {
    ...scenario,
    beta: pathogen.seir.beta,
    sigma: pathogen.seir.sigma,
    gamma: pathogen.seir.gamma,
    ifr: pathogen.seir.ifr,
  };
}
