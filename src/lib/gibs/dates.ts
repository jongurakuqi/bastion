/** Daily date helpers for GIBS composites. Dates are UTC calendar days. */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(value: string): boolean {
  const match = DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function shiftDate(iso: string, days: number): string {
  const match = DAY.exec(iso);
  if (!match) throw new Error("bad date");
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days);
  return new Date(utc).toISOString().slice(0, 10);
}

export function dateInRange(iso: string, today: string): boolean {
  if (!isIsoDate(iso)) return false;
  if (iso > today) return false;
  return iso >= "2000-01-01";
}

/** Today, then each earlier day, up to `back` days. `back` 5 means today plus five earlier days. */
export function fallbackDates(today: string, back: number): string[] {
  const out: string[] = [];
  for (let i = 0; i <= back; i++) out.push(shiftDate(today, -i));
  return out;
}

export type DateChoice = {
  date: string;
  probed: string[];
  windowMissed: boolean;
};

/**
 * Walk candidate dates until `hasPicture` is true.
 * The window is today back through `windowDays`. The default limit matches that window.
 */
export async function chooseNewestDate(
  today: string,
  hasPicture: (date: string) => Promise<boolean>,
  windowDays = 5,
  limitDays = 5,
): Promise<DateChoice | null> {
  const probed: string[] = [];
  for (let i = 0; i <= limitDays; i++) {
    const date = shiftDate(today, -i);
    probed.push(date);
    if (await hasPicture(date)) {
      return { date, probed, windowMissed: i > windowDays };
    }
  }
  return null;
}
