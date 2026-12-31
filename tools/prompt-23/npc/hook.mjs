/**
 * Resolve hook for the Prompt 23 NPC meters. Lets Node load the product modules untouched:
 * - "@/x" maps to "<repo>/src/x" (the tsconfig path alias).
 * - extensionless relative and aliased imports get ".ts".
 */

const SRC = new URL("../../../src/", import.meta.url);

export function resolve(specifier, context, nextResolve) {
  let spec = specifier;
  if (spec.startsWith("@/")) spec = new URL(spec.slice(2), SRC).href;
  const local = spec.startsWith("./") || spec.startsWith("../") || spec.startsWith("file:");
  if (local && !/\.[a-z0-9]+$/i.test(spec)) spec += ".ts";
  return nextResolve(spec, context);
}
