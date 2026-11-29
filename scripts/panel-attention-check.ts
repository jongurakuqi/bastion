/**
 * Opening one work panel folds the other work panels and leaves the chrome.
 */
import { foldForAttention, type AttentionPanel } from "../src/lib/ui/panel-attention.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const open: AttentionPanel[] = [
  { id: "layers", kind: "chrome", collapsed: false },
  { id: "legend", kind: "chrome", collapsed: false },
  { id: "people-day", kind: "work", collapsed: false },
  { id: "slideout", kind: "work", collapsed: false },
  { id: "settings", kind: "work", collapsed: false },
  { id: "building", kind: "work", collapsed: true },
  { id: "pathogens", kind: "work", collapsed: true },
];

const forBuilding = foldForAttention("building", open.map((p) => (p.id === "building" ? { ...p, collapsed: false } : p)));
check(forBuilding.includes("people-day") && forBuilding.includes("slideout") && forBuilding.includes("settings"), `building did not clear the other work: ${forBuilding}`);
check(!forBuilding.includes("layers") && !forBuilding.includes("legend") && !forBuilding.includes("building"), `building folded chrome or itself: ${forBuilding}`);
check(!forBuilding.includes("pathogens"), "a panel that was already folded was listed again");

check(foldForAttention("layers", open).length === 0, "opening the layer list folded other panels");
check(foldForAttention("legend", open).length === 0, "the legend folded other panels");

const forPeople = foldForAttention("people-day", open);
check(forPeople.includes("slideout") && forPeople.includes("settings") && !forPeople.includes("people-day"), `people: ${forPeople}`);

console.log(JSON.stringify({ ok: failures.length === 0, failures }));
process.exit(failures.length === 0 ? 0 : 1);
