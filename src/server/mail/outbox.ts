import fs from "node:fs";
import path from "node:path";
import type { Queryable } from "../dal/db";
import { claimQueuedMail, enqueueMail, markMailFailed, markMailSent } from "../dal/misc";
import type { OutboxRow } from "../dal/misc";
import { clock } from "../clock";
import { config } from "../config";
import { uuid } from "../crypto";
import { createInternetTransport, mailContent } from "./internet";
import { activationParts, renderMail } from "./templates";
import type { MailTemplate, MailVars } from "./templates";

export interface MailTransport {
  send(m: OutboxRow): Promise<void>;
}

/** Development transport: writes each message to .data/outbox/ and logs one line (no body, no links). */
export const fileTransport: MailTransport = {
  async send(m) {
    const dir = path.join(config.dataDir, "outbox");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${m.created_at.toISOString().replace(/[:.]/g, "-")}-${m.template}-${m.id.slice(0, 8)}.eml`);
    const card = activationParts(m.template, m.body_text);
    const eml = `X-Bastion-Template: ${m.template}\n${mailContent({
      from: "Bastion <security@localhost>",
      to: m.recipient,
      subject: m.subject,
      text: m.body_text,
      html: card?.html,
      image: card?.image,
    })}`;
    fs.writeFileSync(file, eml, { mode: 0o600 });
    console.info(`[bastion-mail] ${m.template} saved locally. No mail provider is configured, so it was not sent.`);
  },
};

/** In-memory transport for tests. */
export function memoryTransport(): MailTransport & { sent: OutboxRow[] } {
  const sent: OutboxRow[] = [];
  return { sent, async send(m) { sent.push(m); } };
}

const g = globalThis as typeof globalThis & { __bxMailTransport?: MailTransport; __bxMailTimer?: ReturnType<typeof setTimeout> | null };

export function setTransport(t: MailTransport): void {
  g.__bxMailTransport = t;
}

function transport(): MailTransport {
  return g.__bxMailTransport ?? createInternetTransport() ?? fileTransport;
}

/** Queues a message inside the caller's transaction. Delivery happens after commit. */
export async function queueMail(template: MailTemplate, recipient: string, vars: MailVars, tx?: Queryable): Promise<void> {
  const { subject, body } = renderMail(template, vars);
  await enqueueMail({ id: uuid(), template, recipient, subject, body, now: clock.now() }, tx);
  scheduleDelivery();
}

export function scheduleDelivery(): void {
  if (g.__bxMailTimer) return;
  g.__bxMailTimer = setTimeout(() => {
    g.__bxMailTimer = null;
    deliverOutbox().catch((err) => console.error("[bastion-mail] delivery run failed", err instanceof Error ? err.message : err));
  }, 0);
}

export async function deliverOutbox(limit = 50): Promise<number> {
  const batch = await claimQueuedMail(limit);
  let sent = 0;
  for (const m of batch) {
    try {
      await transport().send(m);
      await markMailSent(m.id);
      sent++;
    } catch {
      await markMailFailed(m.id, m.attempts >= 5);
    }
  }
  return sent;
}
