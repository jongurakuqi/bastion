/**
 * Exit 0 when every path is allowed.
 * Exit 2 when a protected path is included, and print the matches.
 * Usage: node --experimental-strip-types tools/metrics/guardrails.ts <file...>
 */

export const PROTECTED: { area: string; prefix: string }[] = [
  { area: "authentication", prefix: "src/server/auth/" },
  { area: "sessions", prefix: "src/server/session/" },
  { area: "identity", prefix: "src/server/services/identity.ts" },
  { area: "security", prefix: "src/server/services/security.ts" },
  { area: "sign-in routes", prefix: "src/app/api/auth/" },
  { area: "sign-in pages", prefix: "src/app/(auth)/" },
  { area: "privacy service", prefix: "src/server/services/privacy.ts" },
  { area: "account api", prefix: "src/app/api/account/" },
  { area: "account deletion and export", prefix: "src/app/(account)/account/privacy/" },
  { area: "encryption", prefix: "src/server/crypto.ts" },
  { area: "billing", prefix: "src/server/billing/" },
  { area: "audio", prefix: "src/lib/dashboard/sound.ts" },
  { area: "audio files", prefix: "public/audio/" },
  { area: "population source data", prefix: "public/data/population/" },
];

export function normalise(file: string): string {
  return file.replaceAll("\\", "/").replace(/^\.\//, "");
}

export function hits(files: readonly string[]): { file: string; area: string }[] {
  const found: { file: string; area: string }[] = [];
  for (const raw of files) {
    const file = normalise(raw);
    for (const rule of PROTECTED) {
      if (file === rule.prefix || file.startsWith(rule.prefix)) found.push({ file, area: rule.area });
    }
  }
  return found;
}

function main() {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("usage: guardrails.ts <file...>");
    process.exit(1);
  }
  const found = hits(files);
  if (found.length === 0) {
    console.log(JSON.stringify({ ok: true, checked: files.length }));
    return;
  }
  console.error(JSON.stringify({ ok: false, label: "needs-human", hits: found }, null, 2));
  process.exit(2);
}

const invoked = process.argv[1]?.includes("guardrails.ts");
if (invoked) main();
