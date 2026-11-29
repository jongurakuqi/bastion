import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Calendar date in Europe/Berlin, YYYY-MM-DD. */
export function berlinDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function reportsDir(date = berlinDate()): string {
  const dir = path.join(process.cwd(), "reports", date);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function writeReport(name: string, body: unknown, date = berlinDate()): string {
  const file = path.join(reportsDir(date), name);
  writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
  return file;
}
