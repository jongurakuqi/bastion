/** Where results go, and the small statistics the meters share. */

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const REPO = fileURLToPath(new URL("../../../../", import.meta.url));
export const DATA_DIR = `${REPO}docs/audit/prompt-23/data/`;

export const DEMO_LABEL =
  "DEMO DATA. Street people are a synthetic sample placed by the product on real OpenStreetMap routes. No real person is represented.";
export const LOAD_LABEL =
  "Taken under load: two other measurement agents were using the same machine and the same dev server. Treat timings as upper bounds.";

export function writeJson(name: string, body: Record<string, unknown>): string {
  mkdirSync(DATA_DIR, { recursive: true });
  const file = `${DATA_DIR}${name}.json`;
  const doc = { label: DEMO_LABEL, tool: `tools/prompt-23/npc (${name})`, writtenAt: new Date().toISOString(), ...body };
  writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
  return file;
}

export function entropyBits(counts: Iterable<number>): number {
  let total = 0;
  const list: number[] = [];
  for (const c of counts) {
    if (c > 0) {
      list.push(c);
      total += c;
    }
  }
  if (total <= 0) return 0;
  let h = 0;
  for (const c of list) {
    const p = c / total;
    h -= p * Math.log2(p);
  }
  return h;
}

export function mean(list: number[]): number {
  if (list.length === 0) return 0;
  let s = 0;
  for (const v of list) s += v;
  return s / list.length;
}

export function quantile(list: number[], q: number): number {
  if (list.length === 0) return 0;
  const sorted = [...list].sort((a, b) => a - b);
  const at = Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))));
  return sorted[at]!;
}

export function round(v: number, digits = 2): number {
  const k = 10 ** digits;
  return Math.round(v * k) / k;
}

export function pct(v: number, digits = 1): number {
  return round(v * 100, digits);
}

export function sha256(parts: (string | ArrayBufferView)[]): string {
  const h = createHash("sha256");
  for (const p of parts) {
    if (typeof p === "string") h.update(p);
    else h.update(Buffer.from(p.buffer, p.byteOffset, p.byteLength));
  }
  return h.digest("hex");
}
