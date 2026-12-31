/** Data-age badge for a daily GIBS composite. */

export type AgeTone = "neutral" | "amber" | "red";

export type AgeBadge = {
  text: string;
  tone: AgeTone;
  hours: number;
};

function hoursSinceCompositeStart(date: string, now: Date): number {
  const start = Date.parse(`${date}T00:00:00Z`);
  return Math.max(0, (now.getTime() - start) / 3_600_000);
}

function agePhrase(hours: number): string {
  if (hours < 48) return `about ${Math.max(1, Math.round(hours))} h ago`;
  const days = Math.max(1, Math.round(hours / 24));
  return `about ${days} days ago`;
}

export function ageTone(hours: number, stale: boolean): AgeTone {
  if (stale || hours > 5 * 24) return "red";
  if (hours >= 36) return "amber";
  return "neutral";
}

export function dailyAgeBadge(date: string, now: Date, cached: boolean, stale: boolean): AgeBadge {
  const hours = hoursSinceCompositeStart(date, now);
  const tone = ageTone(hours, stale);
  const parts = [`Captured ${date}`, "Daily composite", agePhrase(hours)];
  if (cached) parts.push("Cached");
  if (tone === "red") parts.push("Older picture");
  return { text: parts.join(" - "), tone, hours };
}

export function staticAgeBadge(cached: boolean, stale: boolean): AgeBadge {
  const parts = ["Blue Marble", "static base", "no daily capture date"];
  if (cached) parts.push("Cached");
  if (stale) parts.push("Older picture");
  return { text: parts.join(" - "), tone: stale ? "red" : "neutral", hours: 0 };
}
