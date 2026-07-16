export const INSTITUTE = {
  name: "Apex Atlantic Policy Institute",
  shortName: "AAPEI",
  tagline: "for Free Expression & Innovation",
  legalName:
    "Apex Atlantic Policy Institute for Free Expression Innovation",
  founded: "2024",
  headquarters: "Washington, D.C. · Halifax · Brussels",
  linkedIn:
    "https://www.linkedin.com/company/apex-atlantic-policy-institute-for-free-expression-innovation/",
  email: "contact@aapei.org",
  press: "press@aapei.org",
} as const;

export const NAV_LINKS = [
  { href: "/research", label: "Research" },
  { href: "/programs", label: "Programs" },
  { href: "/publications", label: "Publications" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export const HERO = {
  eyebrow: "Transatlantic policy · expression · innovation",
  headline: "Where free expression meets responsible innovation.",
  subhead:
    "AAPEI advances evidence-based policy on speech, platforms, and democratic resilience—connecting researchers, lawmakers, and builders across the Atlantic.",
  primaryCta: { label: "Explore research", href: "/research" },
  secondaryCta: { label: "View programs", href: "/programs" },
} as const;

export const STATS = [
  { value: "12", label: "Active research tracks" },
  { value: "48", label: "Policy briefs published" },
  { value: "9", label: "Atlantic partner hubs" },
  { value: "3", label: "Open data instruments" },
] as const;

export const PILLARS = [
  {
    id: "expression",
    title: "Free expression",
    description:
      "Mapping how democratic societies protect dissent, journalism, and civic debate in an age of algorithmic amplification.",
    topics: ["Platform liability", "Press freedom", "Academic speech"],
  },
  {
    id: "democracy",
    title: "Democratic resilience",
    description:
      "Measuring erosion in the information environment and designing guardrails that preserve elections, courts, and open inquiry.",
    topics: ["Disinformation", "Election integrity", "Institutional trust"],
  },
  {
    id: "innovation",
    title: "Innovation policy",
    description:
      "Aligning regulation with invention—sandboxing emerging tech while keeping markets competitive and rights-forward.",
    topics: ["AI governance", "Competition", "Digital trade"],
  },
  {
    id: "atlantic",
    title: "Atlantic cooperation",
    description:
      "Bridging U.S., Canadian, and European policy communities on shared challenges in speech, privacy, and security.",
    topics: ["EU–US alignment", "Cross-border data", "NATO-adjacent tech"],
  },
] as const;

export const PROGRAMS = [
  {
    slug: "expression-index",
    title: "Atlantic Expression Index",
    status: "Flagship",
    summary:
      "A comparative index scoring legal protections, platform practices, and civic outcomes across Atlantic democracies.",
    outcomes: ["Annual report", "Country dashboards", "Legislative toolkits"],
  },
  {
    slug: "fellowship",
    title: "APEX Fellowship",
    status: "Applications open",
    summary:
      "Twelve-month residencies for scholars, technologists, and journalists working at the intersection of speech and systems design.",
    outcomes: ["Stipend", "Policy lab access", "Publication support"],
  },
  {
    slug: "policy-lab",
    title: "Innovation Policy Lab",
    status: "Ongoing",
    summary:
      "Rapid-cycle workshops with regulators and founders to prototype governance models for AI, identity, and open protocols.",
    outcomes: ["Model statutes", "Red-team memos", "Pilot agreements"],
  },
  {
    slug: "briefings",
    title: "Atlantic Briefings",
    status: "By invitation",
    summary:
      "Confidential sessions for legislators and agency leads on emerging expression and innovation risks—with actionable options menus.",
    outcomes: ["Scenario decks", "Expert panels", "Follow-on research"],
  },
] as const;

export const PUBLICATIONS = [
  {
    type: "Working Paper",
    date: "May 2026",
    title: "High-reach platforms and court-adjudicated falsity: a transatlantic framework",
    authors: "M. Chen, J. Okonkwo",
    excerpt:
      "Proposes adversarial, court-only determinations for demonstrably false statements at scale—without prior restraint on political speech.",
    href: "#",
  },
  {
    type: "Policy Brief",
    date: "Apr 2026",
    title: "Academic freedom metrics for public universities",
    authors: "S. Laurent",
    excerpt:
      "Introduces reproducible indicators for chilling effects, disinvitations, and research security overreach.",
    href: "#",
  },
  {
    type: "Data Note",
    date: "Mar 2026",
    title: "Expression Index 2026: preview indicators",
    authors: "AAPEI Data Desk",
    excerpt:
      "First public slice of the Atlantic Expression Index—covering twelve jurisdictions and four platform governance dimensions.",
    href: "#",
  },
  {
    type: "Testimony",
    date: "Feb 2026",
    title: "Innovation sandboxes and speech-preserving AI audits",
    authors: "R. Alvarez",
    excerpt:
      "Submitted to a joint committee on digital services—arguing for independent audit rights tied to transparency, not content mandates.",
    href: "#",
  },
] as const;

export const TEAM = [
  {
    name: "Dr. Elena Marchetti",
    role: "Executive Director",
    bio: "Former chief counsel for a major platform; JD Yale, PhD political theory LSE.",
  },
  {
    name: "James Okonkwo",
    role: "Director of Research",
    bio: "Political economist focused on democratic backsliding and information markets.",
  },
  {
    name: "Sofia Laurent",
    role: "Academic Freedom Lead",
    bio: "Historian of higher education policy; advises university boards on speech codes.",
  },
  {
    name: "Rafael Alvarez",
    role: "Innovation Policy Fellow",
    bio: "Engineer-turned-regulator; led sandbox programs in two G7 jurisdictions.",
  },
] as const;

export const PARTNERS = [
  "Atlantic universities consortium",
  "Civic tech funders network",
  "Transatlantic legislators forum",
  "Open metrics coalition",
] as const;

export const ABOUT = {
  mission:
    "AAPEI exists to strengthen democratic discourse and innovation policy across the Atlantic—through rigorous research, transparent data, and practical options for decision-makers.",
  vision:
    "A transatlantic public square where expression is protected, innovation is accountable, and institutions earn trust by design—not by default.",
  values: [
    {
      title: "Evidence first",
      body: "We publish methods, data, and dissenting views—not just conclusions.",
    },
    {
      title: "Rights-forward",
      body: "Political speech and press freedom stay outside prior restraint; accountability targets measurable harm.",
    },
    {
      title: "Atlantic by design",
      body: "Policy solutions must work in Washington, Ottawa, Brussels, and the cities between.",
    },
    {
      title: "Builder-aware",
      body: "Regulation should be legible to engineers and founders, not only to lawyers.",
    },
  ],
} as const;
