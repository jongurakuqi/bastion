export function resolve(specifier, context, nextResolve) {
  const relative = specifier.startsWith("./") || specifier.startsWith("../");
  const bare = !specifier.endsWith(".ts") && !specifier.endsWith(".js") && !specifier.endsWith(".json");
  if (relative && bare) return nextResolve(specifier + ".ts", context);
  return nextResolve(specifier, context);
}
