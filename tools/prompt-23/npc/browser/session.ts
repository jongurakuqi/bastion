/**
 * Signs this tool's own Chrome profile in to the local app.
 * Uses a local test account with an @example.test address, created through the gate at "/".
 * The password lives in a 0600 file under /tmp and is never printed.
 */

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { sleep, type Page } from "./cdp";

export const APP = "http://localhost:3000";
const EMAIL_FILE = "/tmp/p23-npc-email.txt";
const PASS_FILE = "/tmp/p23-npc-pass.txt";

const SET_INPUT = `(sel, value) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}`;

async function setInput(page: Page, selector: string, value: string): Promise<boolean> {
  return page.eval<boolean>(`(${SET_INPUT})(${JSON.stringify(selector)}, ${JSON.stringify(value)})`);
}

async function path(page: Page): Promise<string> {
  return page.eval<string>("location.pathname");
}

export async function signedIn(page: Page): Promise<boolean> {
  await page.goto(`${APP}/dashboard`, 1200);
  return (await path(page)) === "/dashboard";
}

function credentials(): { email: string; password: string } {
  if (existsSync(EMAIL_FILE) && existsSync(PASS_FILE)) {
    return { email: readFileSync(EMAIL_FILE, "utf8").trim(), password: readFileSync(PASS_FILE, "utf8").trim() };
  }
  const email = `p23-npc-${randomBytes(4).toString("hex")}@example.test`;
  const password = randomBytes(18).toString("base64url");
  writeFileSync(EMAIL_FILE, `${email}\n`, { mode: 0o600 });
  writeFileSync(PASS_FILE, `${password}\n`, { mode: 0o600 });
  return { email, password };
}

/**
 * Returns how the session was obtained. Throws when the gate does not let the account in.
 * The gate's create-account form registers and then signs in, and it accepts an address that
 * already has an account, so the same path serves a first run and a rerun.
 */
export async function ensureSession(page: Page): Promise<"existing" | "gate"> {
  if (await signedIn(page)) return "existing";
  const cred = credentials();
  await page.goto(`${APP}/`, 2000);
  if (!(await setInput(page, 'input[name="username"]', cred.email))) throw new Error("gate: email field not found");
  await sleep(200);
  // "Continue with passkey" is also a button on this form, so submit the form itself.
  await page.eval(`document.querySelector('input[name="username"]').form.requestSubmit()`);
  await sleep(500);
  await setInput(page, 'input[name="name"]', "Street Meter");
  await setInput(page, 'input[name="password"]', cred.password);
  await sleep(150);
  await page.eval(`document.querySelector('input[name="password"]').form.requestSubmit()`);
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    if ((await path(page)) === "/dashboard") return "gate";
  }
  const note = await page.eval<string>(`(document.querySelector('[role="alert"]')?.textContent ?? document.body.innerText.slice(0, 300))`);
  throw new Error(`gate: did not reach the dashboard. Page says: ${note.replace(/\s+/g, " ").slice(0, 200)}`);
}
