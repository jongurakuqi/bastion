/**
 * Console mode for the two-mode shell.
 * Simulation is the existing outbreak console. Satellite is the imagery instrument.
 * The choice is part of the shareable URL and is remembered per user and per scenario.
 */

export type ConsoleMode = "simulation" | "satellite";

export const MODE_PARAM = "mode";
export const MODE_STORAGE_KEY = "bastion.console-mode.v1";
export const MODE_FADE_MS = 180;

export type ModeMemory = {
  user: string;
  byScenario: Record<string, ConsoleMode>;
};

export function isConsoleMode(value: string | null | undefined): value is ConsoleMode {
  return value === "simulation" || value === "satellite";
}

export function parseMode(raw: string | null | undefined): ConsoleMode | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase();
  return isConsoleMode(value) ? value : null;
}

export function otherMode(mode: ConsoleMode): ConsoleMode {
  return mode === "satellite" ? "simulation" : "satellite";
}

/** URL wins. Otherwise the remembered choice for this user and scenario. Otherwise simulation. */
export function resolveMode(input: {
  urlMode: string | null | undefined;
  remembered: ConsoleMode | null | undefined;
}): ConsoleMode {
  return parseMode(input.urlMode) ?? input.remembered ?? "simulation";
}

export function readMemory(raw: string | null, user: string): ModeMemory {
  const empty: ModeMemory = { user, byScenario: {} };
  if (!raw) return empty;
  try {
    const parsed = JSON.parse(raw) as { users?: Record<string, Record<string, string>> };
    const saved = parsed.users?.[user] ?? {};
    const byScenario: Record<string, ConsoleMode> = {};
    for (const [scenarioId, mode] of Object.entries(saved)) {
      if (isConsoleMode(mode)) byScenario[scenarioId] = mode;
    }
    return { user, byScenario };
  } catch {
    return empty;
  }
}

export function writeMemory(previousRaw: string | null, user: string, scenarioId: string, mode: ConsoleMode): string {
  let users: Record<string, Record<string, ConsoleMode>> = {};
  if (previousRaw) {
    try {
      const parsed = JSON.parse(previousRaw) as { users?: Record<string, Record<string, string>> };
      if (parsed.users && typeof parsed.users === "object") {
        for (const [id, modes] of Object.entries(parsed.users)) {
          const clean: Record<string, ConsoleMode> = {};
          for (const [scenario, value] of Object.entries(modes ?? {})) {
            if (isConsoleMode(value)) clean[scenario] = value;
          }
          users[id] = clean;
        }
      }
    } catch {
      users = {};
    }
  }
  users[user] = { ...(users[user] ?? {}), [scenarioId]: mode };
  return JSON.stringify({ users });
}

export function rememberedMode(memory: ModeMemory, scenarioId: string): ConsoleMode | null {
  return memory.byScenario[scenarioId] ?? null;
}

/** Keep every existing query value and set mode. Simulation stays explicit so a shared link is unambiguous. */
export function withModeParam(search: string, mode: ConsoleMode): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  params.set(MODE_PARAM, mode);
  const next = params.toString();
  return next ? `?${next}` : "";
}

export function modeFromSearch(search: string): ConsoleMode | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return parseMode(params.get(MODE_PARAM));
}
