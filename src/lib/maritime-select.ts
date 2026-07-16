import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";

/** Click = open detail panel. promptCorridor = ask before corridor map view. openCorridor = enter corridor view immediately. */
export type MaritimeSelectOpts = { promptCorridor?: boolean; openCorridor?: boolean };

export type CorridorPrompt =
  | { kind: "choke"; id: ChokepointId }
  | { kind: "port"; id: PortId };

export function corridorPromptKey(p: CorridorPrompt): string {
  return `${p.kind}:${p.id}`;
}
