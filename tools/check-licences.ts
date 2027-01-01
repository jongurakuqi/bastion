/**
 * Fail the build when a GPL or AGPL package is reachable from the app's
 * production dependencies, or when a file under src/ imports a blocked path.
 *
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types tools/check-licences.ts
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

type Blocks = {
  blockedImports: string[];
  blockedPathPrefixes: string[];
};

type PackageJson = {
  name?: string;
  version?: string;
  license?: unknown;
  licenses?: unknown;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
};

type LicenceReads = {
  packages: Record<string, { licence: string; source: string }>;
};

const root = process.cwd();
const failures: string[] = [];

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

function licenceText(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(licenceText).filter(Boolean).join(" OR ");
  if (typeof value === "object" && value !== null && "type" in value) {
    return String((value as { type: unknown }).type ?? "");
  }
  return "";
}

function optionIsGplOrAgpl(option: string): boolean {
  const text = option.toUpperCase();
  if (text.includes("LGPL")) return false;
  return /\bAGPL\b/.test(text) || /\bGPL\b/.test(text);
}

function isGplOrAgpl(licence: string): boolean {
  const upper = licence.toUpperCase();
  if (upper.includes("GNU GENERAL PUBLIC LICENSE") && !upper.includes("LESSER GENERAL PUBLIC LICENSE")) {
    return true;
  }
  if (upper.includes("GNU AFFERO GENERAL PUBLIC LICENSE")) return true;
  const options = licence
    .split(/\s+OR\s+/i)
    .map((part) => part.replace(/[()]/g, "").trim())
    .filter(Boolean);
  if (options.length === 0) return false;
  return options.every(optionIsGplOrAgpl);
}

function licenceFileText(dir: string): string {
  for (const name of ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENCE", "LICENCE.md", "COPYING"]) {
    const file = path.join(dir, name);
    if (existsSync(file)) return readFileSync(file, "utf8");
  }
  return "";
}

function packageDir(name: string, fromDir: string): string | null {
  let dir = fromDir;
  while (true) {
    const candidate = path.join(dir, "node_modules", name);
    if (existsSync(path.join(candidate, "package.json"))) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function scanProductionPackages(): void {
  const rootPkg = readJson<PackageJson>(path.join(root, "package.json"));
  const reads = readJson<LicenceReads>(path.join(root, "tools/licence-reads.json"));
  const queue: { name: string; optional: boolean }[] = [
    ...Object.keys(rootPkg.dependencies ?? {}).map((name) => ({ name, optional: false })),
    ...Object.keys(rootPkg.optionalDependencies ?? {}).map((name) => ({ name, optional: true })),
  ];
  const seen = new Set<string>();

  while (queue.length > 0) {
    const next = queue.pop();
    if (!next || seen.has(next.name)) continue;
    seen.add(next.name);
    const dir = packageDir(next.name, root);
    if (!dir) {
      if (!next.optional) {
        failures.push(`production dependency ${next.name} is not installed, so its licence cannot be read`);
      }
      continue;
    }
    const pkg = readJson<PackageJson>(path.join(dir, "package.json"));
    const recorded = reads.packages[`${next.name}@${pkg.version ?? ""}`];
    const licence =
      licenceText(pkg.license) || licenceText(pkg.licenses) || licenceFileText(dir) || recorded?.licence || "";
    if (!licence) {
      failures.push(`${next.name} has no licence field and no licence file`);
      continue;
    }
    if (isGplOrAgpl(licence)) {
      failures.push(`${next.name} is GPL or AGPL, which is not allowed in the app bundle or server process`);
    }
    for (const dep of Object.keys(pkg.dependencies ?? {})) {
      queue.push({ name: dep, optional: false });
    }
    for (const dep of Object.keys(pkg.optionalDependencies ?? {})) {
      queue.push({ name: dep, optional: true });
    }
  }
}

function importSpecifiers(source: string): string[] {
  const found: string[] = [];
  const pattern =
    /(?:import|export)\s+(?:type\s+)?(?:[^'"\n]+?\s+from\s+)?["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\s*\(\s*["']([^"']+)["']\s*\)/g;
  for (const match of source.matchAll(pattern)) {
    const spec = match[1] ?? match[2] ?? match[3];
    if (spec) found.push(spec);
  }
  return found;
}

function walk(dir: string, files: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, files);
      continue;
    }
    if (/\.(ts|tsx|js|mjs|cjs)$/.test(name)) files.push(full);
  }
}

function scanBlockedImports(): void {
  const blocks = readJson<Blocks>(path.join(root, "tools/licence-blocks.json"));
  const files: string[] = [];
  walk(path.join(root, "src"), files);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const spec of importSpecifiers(source)) {
      const normalised = spec.replaceAll("\\", "/");
      for (const blocked of blocks.blockedImports) {
        if (normalised.includes(blocked)) {
          failures.push(`${path.relative(root, file)} imports blocked path ${spec}`);
        }
      }
      for (const prefix of blocks.blockedPathPrefixes) {
        if (normalised === prefix || normalised.startsWith(`${prefix}/`) || normalised.includes(`/${prefix}/`)) {
          failures.push(`${path.relative(root, file)} imports blocked path ${spec}`);
        }
      }
    }
  }
}

scanProductionPackages();
scanBlockedImports();

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("licence check ok");
