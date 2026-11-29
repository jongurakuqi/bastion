/** CIC month clock. Boundaries are calendar dates in Europe/Berlin. */

const TZ = "Europe/Berlin";

export type MonthKey = { year: number; month: number };

export const MONTH_SCENARIO_ID = "covid-lombardy-2020";

function parts(now: Date): { year: number; month: number; day: number } {
  const list = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const pick = (type: string) => Number(list.find((p) => p.type === type)?.value);
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

export function berlinMonth(now: Date): MonthKey {
  const p = parts(now);
  return { year: p.year, month: p.month };
}

/** UTC midnight of the Berlin calendar date, for day counts only. */
function berlinUtcDay(now: Date): number {
  const p = parts(now);
  return Date.UTC(p.year, p.month - 1, p.day);
}

/** Whole Berlin days until 00:00 on the 1st, when the board resets. */
export function daysUntilReset(now: Date): number {
  const p = parts(now);
  const next = Date.UTC(p.year, p.month, 1);
  return Math.max(0, Math.round((next - berlinUtcDay(now)) / 86_400_000));
}

export function resetLabel(days: number): string {
  if (days <= 0) return "Board resets today";
  if (days === 1) return "Board resets in 1 day";
  return `Board resets in ${days} days`;
}

/**
 * Featured seed for the month. November 2026 is the opening topic, seed 7F3A-0B01.
 * Other months stay deterministic so the same calendar day always names the same seed.
 */
export function monthSeed(key: MonthKey): string {
  if (key.year === 2026 && key.month === 11) return "7F3A-0B01";
  const n = (key.year * 12 + key.month) >>> 0;
  const hex = n.toString(16).toUpperCase().padStart(8, "0").slice(-8);
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

/** The short seed printed on the board. November 2026 reads 7F3A. */
export function monthSeedLabel(key: MonthKey): string {
  return monthSeed(key).slice(0, 4);
}
