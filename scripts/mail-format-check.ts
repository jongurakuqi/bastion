/**
 * The activation message is plain text, and a line of "." in the body cannot end the SMTP data.
 * Run: node --import ./scripts/register-ts.mjs --experimental-strip-types scripts/mail-format-check.ts
 */
import { mailContent, smtpData } from "../src/server/mail/internet.ts";
import { activationMarkPng } from "../src/server/mail/mark.ts";
import { activationParts, renderMail } from "../src/server/mail/templates.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const mail = renderMail("verify_email", { name: "Ada", link: "http://localhost:3000/verify?token=example" });
check(mail.subject === "Activate your Bastion account", `subject: ${mail.subject}`);
check(mail.body.includes("You are registered."), "missing registration line");
check(mail.body.includes("Open this link to activate your account:"), "missing activation line");
check(mail.body.includes("http://localhost:3000/verify?token=example"), "missing link");
check(mail.body.split("\n").length < 12, "the plain text got long");
check(!mail.body.includes("local outbox"), "the activation mail still talks about the local outbox");
check(!!mail.html && mail.html.includes(">Activate<"), "missing the button");
check(!!mail.html && mail.html.includes("cid:bastion-mark.png"), "missing the mark");
check(!!mail.html && !mail.html.includes("<script"), "html must not carry a script");
check(!!mail.html && mail.html.includes("http://localhost:3000/verify?token=example"), "html missing the link");

const mark = activationMarkPng();
check(mark[0] === 137 && mark[1] === 80 && mark[2] === 78 && mark[3] === 71, "mark is not a png");
const parts = activationParts("verify_email", mail.body);
check(parts !== null && parts.html.includes(">Activate<"), "stored mail did not rebuild the card");
const mime = mailContent({
  from: "Bastion <security@bastionsimulation.com>",
  to: "ada@institute.eu",
  subject: mail.subject,
  text: mail.body,
  html: parts?.html,
  image: parts?.image,
});
check(mime.includes("multipart/alternative"), "mime is not multipart");
check(mime.includes("Content-ID: <bastion-mark.png>"), "mime is missing the inline mark");

const data = smtpData("Bastion <security@bastionsimulation.com>", "ada@institute.eu", mail.subject, "Hello\n.\nThere");
check(data.startsWith("From: Bastion <security@bastionsimulation.com>\r\n"), "from header");
check(data.includes("\r\n..\r\n"), "a dot line was not stuffed");
check(data.endsWith("\r\n."), "data does not end at the terminating dot");

console.log(JSON.stringify({ ok: failures.length === 0, failures }));
process.exit(failures.length === 0 ? 0 : 1);
