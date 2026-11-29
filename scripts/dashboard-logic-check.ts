/**
 * Dashboard logic: registry shape, URL state round trip, search, every filter,
 * tabs and sort.
 */
import { AUTHORED_SCENARIOS, DEFAULT_SCENARIO_ID, SCENARIOS, pathogenNames, scenarioById } from "../src/lib/scenarios/registry.ts";
import {
  CATEGORIES,
  DIFFICULTIES,
  ERAS,
  PLAY_TIMES,
  REGION_TAGS,
  TRANSMISSIONS,
  eraOf,
  playTimeOf,
} from "../src/lib/scenarios/meta.ts";
import { DEFAULT_QUERY, SORTS, TABS, type DashboardQuery, matchesSearch, runQuery, tabCounts } from "../src/lib/scenarios/search.ts";
import { activeFilterCount, clearFilters, consoleHref, parseView, serializeView } from "../src/lib/dashboard/url-state.ts";
import { commandBriefingDoc, commandBriefingPlain } from "../src/lib/scenarios/command-briefing.ts";
import { previewCurve } from "../src/lib/scenarios/preview.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const pathogens = new Set(pathogenNames());
const valid = { pathogen: (p: string) => pathogens.has(p), scenario: (id: string) => !!scenarioById(id) };
const lists = { saved: ["cholera-haiti-2010", "ex-005", "missing-id"], recent: ["sars-toronto-2003"] };
const q = (over: Partial<DashboardQuery>): DashboardQuery => ({ ...DEFAULT_QUERY, ...over });

/* Registry */
check(SCENARIOS.length === 281, `registry size ${SCENARIOS.length}, expected 11 authored + 270 drills`);
check(AUTHORED_SCENARIOS.length === 11, `authored ${AUTHORED_SCENARIOS.length}`);
check(SCENARIOS.slice(0, 11).every((s) => s.kind === "authored"), "authored scenarios do not lead the registry");
check(DEFAULT_SCENARIO_ID === "singapore-importation-2027", "default selection");
check(SCENARIOS.every((s) => !/[\u2013\u2014]/.test(s.title + s.summary)), "long dash in titles or summaries");
check(scenarioById("ex-001")?.title === "Drill 001 - New York Metro, open", `drill title ${scenarioById("ex-001")?.title}`);

/* URL state */
const defaultView = parseView(new URLSearchParams(""), valid);
check(serializeView(defaultView) === "", `default view serialises to "${serializeView(defaultView)}"`);
const full: DashboardQuery = {
  tab: "historical",
  q: "Zürich flu",
  cat: "historical",
  era: "2010s",
  region: "africa",
  pathogen: "Plague",
  tx: "contagious",
  diff: "hard",
  time: "medium",
  drills: true,
  sort: "title",
};
const encoded = serializeView({ query: full, sel: "plague-madagascar-2017" });
const decoded = parseView(new URLSearchParams(encoded), valid);
check(JSON.stringify(decoded.query) === JSON.stringify(full), `round trip query: ${JSON.stringify(decoded.query)}`);
check(decoded.sel === "plague-madagascar-2017", "round trip selection");
check(serializeView(decoded) === encoded, "serialise is stable");
const junk = parseView(new URLSearchParams("tab=nope&cat=x&era=1800s&region=mars&pathogen=Nothing&tx=y&diff=z&time=w&drills=yes&sort=size&sel=unknown"), valid);
check(JSON.stringify(junk.query) === JSON.stringify(DEFAULT_QUERY) && junk.sel === null, `invalid params did not fall back: ${JSON.stringify(junk)}`);
check(parseView(new URLSearchParams(`q=${"a".repeat(500)}`), valid).query.q.length === 120, "long query not capped");
check(activeFilterCount(full) === 7 && activeFilterCount(clearFilters(full)) === 0, "filter count / clear");
check(consoleHref("sars-toronto-2003", "4F2A-91C0", 12.7) === "/console?s=sars-toronto-2003&seed=4F2A-91C0&day=12", "console href");

/* Search over title, place and pathogen */
const sars = scenarioById("sars-toronto-2003")!;
check(matchesSearch(sars, "toronto"), "search by place");
check(matchesSearch(sars, "SARS"), "search by title / pathogen");
check(matchesSearch(scenarioById("ebola-west-africa-2014")!, "liberia ebola"), "multi-token search");
check(matchesSearch(scenarioById("covid-lombardy-2020")!, "covid-19"), "search by pathogen name");
check(!matchesSearch(sars, "toronto plague"), "all tokens must match");
check(matchesSearch(scenarioById("cholera-haiti-2010")!, "HAÏTI"), "diacritics-insensitive search");
const searchFeatured = runQuery(SCENARIOS, q({ q: "new york" }), lists);
check(searchFeatured.some((s) => s.kind === "drill"), "search reaches drills from Featured");
check(searchFeatured.every((s) => matchesSearch(s, "new york")), "search results all match");

/* Tabs */
const featured = runQuery(SCENARIOS, q({}), lists);
check(featured.length === 281, `featured default includes every drill: ${featured.length}`);
const authoredOnly = runQuery(SCENARIOS, q({ drills: false }), lists);
check(authoredOnly.length === 11 && authoredOnly.every((s) => s.kind === "authored"), `drills off keeps the authored set: ${authoredOnly.length}`);
const historical = runQuery(SCENARIOS, q({ tab: "historical" }), lists);
check(historical.length === 8 && historical.every((s) => s.verification === "confirmed"), `historical ${historical.length}`);
const hypo = runQuery(SCENARIOS, q({ tab: "hypothetical" }), lists);
check(hypo.length === 273, `hypothetical with drills ${hypo.length}`);
const saved = runQuery(SCENARIOS, q({ tab: "saved" }), lists);
check(saved.map((s) => s.id).join() === "cholera-haiti-2010,ex-005", `saved keeps order and drops unknown ids: ${saved.map((s) => s.id)}`);
check(runQuery(SCENARIOS, q({ tab: "recent" }), lists)[0]?.id === "sars-toronto-2003", "recent");
const counts = tabCounts(SCENARIOS, q({}), lists);
check(counts.featured === 281 && counts.historical === 8 && counts.hypothetical === 273 && counts.saved === 2 && counts.recent === 1, `counts ${JSON.stringify(counts)}`);

/* Every filter, every value: results satisfy it, and the union covers the tab */
const filterDefs: [keyof DashboardQuery, readonly string[], (s: (typeof SCENARIOS)[number]) => string][] = [
  ["cat", CATEGORIES, (s) => s.category],
  ["era", ERAS, (s) => eraOf(s.year.value)],
  ["region", REGION_TAGS, (s) => s.region],
  ["pathogen", [...pathogens], (s) => s.pathogen.name],
  ["tx", TRANSMISSIONS, (s) => s.transmission],
  ["diff", DIFFICULTIES, (s) => s.difficulty],
  ["time", PLAY_TIMES, (s) => playTimeOf(s.playMinutes)],
];
const filterReport: Record<string, Record<string, number>> = {};
for (const [key, values, get] of filterDefs) {
  filterReport[key] = {};
  let union = 0;
  for (const v of values) {
    const res = runQuery(SCENARIOS, q({ drills: true, [key]: v }), lists);
    filterReport[key]![v] = res.length;
    union += res.length;
    check(res.every((s) => get(s) === v), `filter ${key}=${v} leaked a non-matching card`);
  }
  check(union === 281, `filter ${key} values do not partition the registry (${union})`);
}
const combo = runQuery(SCENARIOS, q({ tab: "historical", region: "africa", diff: "hard" }), lists);
check(combo.map((s) => s.id).join() === "plague-madagascar-2017", `combined filters: ${combo.map((s) => s.id)}`);
check(runQuery(SCENARIOS, q({ drills: false, tx: "point_exposure" }), lists).map((s) => s.id).join() === "sverdlovsk-anthrax-1979", "point exposure filter");

/* Sort */
for (const sort of SORTS) {
  const list = runQuery(SCENARIOS, q({ drills: true, sort }), lists);
  const firstDrill = list.findIndex((s) => s.kind === "drill");
  check(list.slice(0, firstDrill).every((s) => s.kind === "authored"), `sort ${sort}: authored do not lead`);
}
const byDate = runQuery(SCENARIOS, q({ drills: false, sort: "date" }), lists).map((s) => s.year.value);
check(byDate.every((y, i) => i === 0 || byDate[i - 1]! >= y), `date sort not newest first: ${byDate}`);
const byTitle = runQuery(SCENARIOS, q({ drills: false, sort: "title" }), lists).map((s) => s.title);
check(byTitle.every((t, i) => i === 0 || byTitle[i - 1]!.localeCompare(t) <= 0), "title sort");
check(TABS.length === 5, "five tabs");

/* The briefing after the dashboard repeats that card, and nothing from the old exercise sheet. */
const still = { distancing: 0, schoolClosed: false, travelReduction: 0, campaignRate: 0 };
for (const meta of AUTHORED_SCENARIOS) {
  const curve = previewCurve(meta);
  const plain = commandBriefingPlain(commandBriefingDoc(meta, still, 0, false));
  check(plain.includes(meta.title) && plain.includes(meta.briefingNote), `${meta.id}: briefing dropped the card`);
  for (const tile of meta.tiles.slice(0, 4)) check(plain.includes(tile.value.display), `${meta.id}: tile ${tile.value.display} missing`);
  for (const stat of curve.stats) check(plain.includes(stat.value), `${meta.id}: curve ${stat.label} ${stat.value} missing`);
  check(!plain.includes("Rapid-response") && !plain.includes("$80"), `${meta.id}: exercise allowance leaked into the briefing`);
}
const sgpCurve = previewCurve(scenarioById("singapore-importation-2027")!);
check(sgpCurve.stats.some((s) => s.label === "Peak" && s.value === "Day 84"), `Singapore peak ${sgpCurve.stats.map((s) => s.value).join(", ")}`);
check(sgpCurve.stats.some((s) => s.label === "Attack rate" && s.value === "95%"), "Singapore attack rate");
const anthrax = commandBriefingPlain(commandBriefingDoc(scenarioById("sverdlovsk-anthrax-1979")!, still, 0, false));
check(anthrax.includes("Onward spread") && anthrax.includes("None"), "point exposure briefing lost the no-spread line");
check(anthrax.includes("not a replay"), "historical note missing");

const report = {
  ok: failures.length === 0,
  failures,
  registry: { total: SCENARIOS.length, authored: AUTHORED_SCENARIOS.length },
  tabCounts: counts,
  featuredOrderByDate: runQuery(SCENARIOS, q({ drills: false }), lists).map((s) => s.id),
  filterCounts: filterReport,
  urlExample: encoded,
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
