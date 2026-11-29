/**
 * Shared harness for scripts/account-*.ts checks.
 * Imported first (statically) so the environment and the "server-only" shim are in place
 * before any src/server module is loaded through dynamic import.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { register } from "node:module";

const hook = `export async function resolve(s, c, n) {
  if (s === "server-only") return { url: "data:text/javascript,export%20%7B%7D", shortCircuit: true };
  return n(s, c);
}`;
register("data:text/javascript," + encodeURIComponent(hook));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bx-account-check-"));
process.env.BX_DB_MODE = "memory";
process.env.BX_DATA_DIR = dir;
process.env.BX_ORIGIN = "http://localhost:3000";
process.env.BX_BREACH_CHECK = process.env.BX_BREACH_CHECK ?? "on";

type Case = { name: string; fn: () => Promise<void> };
const cases: Case[] = [];
let beforeEach: (() => Promise<void>) | null = null;

export function setBeforeEach(fn: () => Promise<void>): void {
  beforeEach = fn;
}

export function test(name: string, fn: () => Promise<void>): void {
  cases.push({ name, fn });
}

export function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`assertion failed: ${msg}`);
}

export function eq<T>(actual: T, expected: T, msg: string): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

export async function rejects(p: Promise<unknown>, code: string, msg: string): Promise<{ code: string; message: string; status: number }> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; message: string; status?: number };
    if (err.code !== code) throw new Error(`${msg}: expected error ${code}, got ${err.code ?? "none"} (${err.message})`);
    return { code: err.code, message: err.message, status: err.status ?? 0 };
  }
  throw new Error(`${msg}: expected error ${code}, but it resolved`);
}

export async function run(title: string): Promise<void> {
  console.log(`\n${title}\n${"-".repeat(title.length)}`);
  let pass = 0;
  let fail = 0;
  const t0 = Date.now();
  for (const c of cases) {
    const start = Date.now();
    try {
      if (beforeEach) await beforeEach();
      await c.fn();
      pass++;
      console.log(`PASS  ${c.name}  (${Date.now() - start} ms)`);
    } catch (e) {
      fail++;
      console.log(`FAIL  ${c.name}\n      ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  console.log(`\n${pass} passed, ${fail} failed, ${cases.length} total in ${Date.now() - t0} ms`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(fail === 0 ? 0 : 1);
}

export const dataDir = dir;
