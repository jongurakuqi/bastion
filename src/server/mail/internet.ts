import net from "node:net";
import tls from "node:tls";

import { config } from "../config";
import type { OutboxRow } from "../dal/misc";
import { activationParts } from "./templates";

function addressOnly(from: string): string {
  const wrapped = from.match(/<([^>]+)>/);
  return (wrapped?.[1] ?? from).trim();
}

/** The message bytes, without the SMTP terminating dot. */
export function mailContent(message: { from: string; to: string; subject: string; text: string; html?: string | null; image?: Buffer | null }): string {
  const text = message.text.replace(/\r?\n/g, "\n");
  const head = [`From: ${message.from}`, `To: ${message.to}`, `Subject: ${message.subject}`, "MIME-Version: 1.0"];
  if (!message.html) {
    return [...head, "Content-Type: text/plain; charset=utf-8", "", text, ""].join("\n");
  }
  const alt = "bastion-alt";
  const lines = [...head, `Content-Type: multipart/alternative; boundary="${alt}"`, "", `--${alt}`, "Content-Type: text/plain; charset=utf-8", "", text, ""];
  if (message.image) {
    const rel = "bastion-rel";
    const b64 = message.image.toString("base64").replace(/.{76}/g, "$&\n");
    lines.push(
      `--${alt}`,
      `Content-Type: multipart/related; boundary="${rel}"`,
      "",
      `--${rel}`,
      "Content-Type: text/html; charset=utf-8",
      "",
      message.html,
      "",
      `--${rel}`,
      "Content-Type: image/png",
      "Content-Transfer-Encoding: base64",
      "Content-ID: <bastion-mark.png>",
      'Content-Disposition: inline; filename="bastion-mark.png"',
      "",
      b64,
      "",
      `--${rel}--`,
      "",
    );
  } else {
    lines.push(`--${alt}`, "Content-Type: text/html; charset=utf-8", "", message.html, "");
  }
  lines.push(`--${alt}--`, "");
  return lines.join("\n");
}

/** Dot-stuff a message so a line of "." is not the end of DATA. */
export function smtpData(from: string, to: string, subject: string, text: string, html?: string | null, image?: Buffer | null): string {
  const stuffed = mailContent({ from, to, subject, text, html, image }).replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
  return stuffed.endsWith("\r\n") ? `${stuffed}.` : `${stuffed}\r\n.`;
}

/** Buffers SMTP replies from the moment it is attached, so a fast banner is not lost. */
class SmtpSession {
  private buf = "";
  private pending: number[] = [];
  private waiters: Array<(code: number) => void> = [];
  private failed: Error | null = null;
  private readonly socket: net.Socket;
  private readonly onData = (chunk: Buffer) => this.push(chunk.toString("utf8"));
  private readonly onError = (err: Error) => {
    this.failed = err;
    this.waiters.splice(0).forEach((waiter) => waiter(0));
  };

  constructor(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", this.onData);
    socket.on("error", this.onError);
  }

  detach(): void {
    this.socket.off("data", this.onData);
    this.socket.off("error", this.onError);
  }

  private push(text: string): void {
    this.buf += text;
    while (this.buf.includes("\n")) {
      const idx = this.buf.indexOf("\n");
      const line = this.buf.slice(0, idx).replace(/\r$/, "");
      this.buf = this.buf.slice(idx + 1);
      if (line.length < 4 || line[3] === "-") continue;
      const code = Number(line.slice(0, 3));
      const waiter = this.waiters.shift();
      if (waiter) waiter(code);
      else this.pending.push(code);
    }
  }

  code(): Promise<number> {
    if (this.failed) return Promise.reject(this.failed);
    const queued = this.pending.shift();
    if (queued !== undefined) return Promise.resolve(queued);
    return new Promise((resolve, reject) => {
      const waiter = (value: number) => {
        clearTimeout(timer);
        if (this.failed) reject(this.failed);
        else resolve(value);
      };
      const timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new Error("mail server timed out"));
      }, 20_000);
      this.waiters.push(waiter);
    });
  }

  async expect(ok: number[]): Promise<void> {
    const code = await this.code();
    if (!ok.includes(code)) throw new Error(`mail server replied ${code}`);
  }

  async command(line: string, ok: number[]): Promise<void> {
    this.socket.write(`${line}\r\n`);
    await this.expect(ok);
  }

  write(data: string): void {
    this.socket.write(data);
  }
}

function connected(socket: net.Socket): Promise<void> {
  const secure = socket instanceof tls.TLSSocket;
  if (secure && socket.encrypted) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const event = secure ? "secureConnect" : "connect";
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      socket.off(event, onReady);
      socket.off("error", onError);
    };
    socket.once(event, onReady);
    socket.once("error", onError);
  });
}

async function deliver(session: SmtpSession, message: OutboxRow, from: string, user: string, pass: string): Promise<void> {
  await session.command("EHLO bastion", [250]);
  if (user) {
    await session.command("AUTH LOGIN", [334]);
    await session.command(Buffer.from(user).toString("base64"), [334]);
    await session.command(Buffer.from(pass).toString("base64"), [235]);
  }
  await session.command(`MAIL FROM:<${addressOnly(from)}>`, [250]);
  await session.command(`RCPT TO:<${message.recipient}>`, [250, 251]);
  await session.command("DATA", [354]);
  const card = activationParts(message.template, message.body_text);
  session.write(`${smtpData(from, message.recipient, message.subject, message.body_text, card?.html, card?.image)}\r\n`);
  await session.expect([250]);
  await session.command("QUIT", [221]);
}

async function sendSmtp(message: OutboxRow): Promise<void> {
  const { smtpHost, smtpPort, smtpUser, smtpPass, from } = config.mail;
  const implicitTls = smtpPort === 465;
  const raw = implicitTls
    ? tls.connect({ host: smtpHost, port: smtpPort, servername: smtpHost })
    : net.connect({ host: smtpHost, port: smtpPort });
  const session = new SmtpSession(raw);
  try {
    await connected(raw);
    await session.expect([220]);
    if (!implicitTls) {
      await session.command("EHLO bastion", [250]);
      await session.command("STARTTLS", [220]);
      session.detach();
      const secure = tls.connect({ socket: raw, servername: smtpHost });
      const secureSession = new SmtpSession(secure);
      try {
        await connected(secure);
        await deliver(secureSession, message, from, smtpUser, smtpPass);
        secure.end();
      } catch (err) {
        secure.destroy();
        throw err;
      }
      return;
    }
    await deliver(session, message, from, smtpUser, smtpPass);
    raw.end();
  } catch (err) {
    raw.destroy();
    throw err;
  }
}

async function sendResend(message: OutboxRow): Promise<void> {
  const card = activationParts(message.template, message.body_text);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.mail.resendKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.mail.from,
      to: [message.recipient],
      subject: message.subject,
      text: message.body_text,
      html: card?.html,
      attachments: card
        ? [{ filename: "bastion-mark.png", content: card.image.toString("base64"), content_type: "image/png", content_id: "bastion-mark.png" }]
        : undefined,
    }),
  });
  if (!res.ok) throw new Error(`mail provider rejected the message (${res.status})`);
}

/** Real delivery when a provider is configured. Otherwise the caller keeps the local outbox. */
export function createInternetTransport(): { send(message: OutboxRow): Promise<void> } | null {
  if (config.mail.resendKey) return { send: sendResend };
  if (config.mail.smtpHost && config.mail.smtpUser && config.mail.smtpPass) return { send: sendSmtp };
  return null;
}
