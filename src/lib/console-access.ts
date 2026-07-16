/** Lightweight console gate — client session only (not a security boundary). */

export const CONSOLE_ACCESS_KEY = "stellar_console_access_v1";

export type ConsoleAccessRecord = {
  email: string;
  mode: "login" | "register" | "guest";
  at: string;
};

export function readConsoleAccess(): ConsoleAccessRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CONSOLE_ACCESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsoleAccessRecord;
    if (!parsed?.email || !parsed?.mode) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeConsoleAccess(record: ConsoleAccessRecord): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CONSOLE_ACCESS_KEY, JSON.stringify(record));
}

export function clearConsoleAccess(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CONSOLE_ACCESS_KEY);
}
