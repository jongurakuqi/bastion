/**
 * Behaviour flags. Off unless the environment sets them, so a change is reversed
 * by unsetting the variable. Names are uppercase words, for example "UNDO_SAVE".
 * Read as BX_FLAG_UNDO_SAVE=1.
 */

export function flag(name: string): boolean {
  const key = `BX_FLAG_${name.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
  const raw = process.env[key];
  return raw === "1" || raw === "true";
}
