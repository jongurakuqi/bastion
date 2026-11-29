import { config } from "../config";
import { activationMarkPng } from "./mark";

export type MailTemplate =
  | "verify_email"
  | "register_existing"
  | "reset_password"
  | "password_changed"
  | "mfa_changed"
  | "mfa_lockout"
  | "passkey_added"
  | "passkey_removed"
  | "recovery_codes_regenerated"
  | "recovery_email_verify"
  | "recovery_email_changed"
  | "primary_email_verify"
  | "primary_email_changed"
  | "new_signin"
  | "export_ready"
  | "deletion_scheduled"
  | "deletion_cancelled"
  | "not_me_done";

export type MailVars = {
  name?: string;
  link?: string;
  notMeLink?: string;
  detail?: string;
  date?: string;
};

const SIGN = "\n\nBastion account security\nThis message was sent because of activity on your Bastion account.";

function notMe(v: MailVars): string {
  return v.notMeLink
    ? `\n\nThis was not me: ${v.notMeLink}\nOpening this link signs out every session on your account and starts recovery.`
    : "";
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Self-contained card. The mark is inline, never a remote image. */
export function activationHtml(v: { name?: string; link: string }, imgSrc = "cid:bastion-mark.png"): string {
  const link = esc(v.link);
  const hello = v.name ? `<p style="margin:0 0 14px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.4;color:#8a8a8a;">Hello ${esc(v.name)}</p>` : "";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Activate your Bastion account</title></head><body style="margin:0;padding:0;background:#000000;">
<div style="display:none;max-height:0;overflow:hidden;">You are registered. Activate your account.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000;">
<tr><td align="center" style="padding:48px 20px;">
<table role="presentation" width="420" cellpadding="0" cellspacing="0" style="width:420px;max-width:420px;">
<tr>
<td valign="top" style="padding:6px 16px 0 2px;font-family:Helvetica,Arial,sans-serif;">
<p style="margin:0 0 18px;font-size:12px;line-height:1;letter-spacing:0.32em;font-weight:700;color:#ffffff;">BASTION</p>
${hello}
</td>
<td width="132" valign="top" style="width:132px;"><img src="${esc(imgSrc)}" width="132" height="132" alt="" style="display:block;width:132px;height:132px;border:0;"></td>
</tr>
<tr><td colspan="2" style="padding:8px 2px 0;font-family:Helvetica,Arial,sans-serif;">
<p style="margin:0;font-size:34px;line-height:1.02;letter-spacing:-0.03em;font-weight:600;color:#ffffff;">You are registered.</p>
<p style="margin:12px 0 0;font-size:15px;line-height:1.45;color:#c8c8c8;">Open the link to activate your account.</p>
</td></tr>
<tr><td colspan="2" style="padding:26px 2px 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#ffffff" style="border-radius:999px;background:#ffffff;">
<a href="${link}" style="display:inline-block;padding:0 28px;line-height:48px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#111111;text-decoration:none;">Activate</a>
</td></tr></table>
</td></tr>
<tr><td colspan="2" style="padding:20px 2px 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#8a8a8a;">Valid for 24 hours. Works once.<br><a href="${link}" style="color:#8a8a8a;text-decoration:underline;">${link}</a></td></tr>
</table>
</td></tr></table></body></html>`;
}

/** HTML for a stored activation message. Other templates stay plain text. */
export function activationParts(template: string, body: string): { html: string; image: Buffer } | null {
  if (template !== "verify_email") return null;
  const link = /https?:\/\/\S+/.exec(body)?.[0];
  if (!link) return null;
  const name = /^Hello ([^,\n]+),/m.exec(body)?.[1];
  return { html: activationHtml({ name, link }), image: activationMarkPng() };
}

/** Plain text, plus HTML for the activation card. No tracking pixels, no remote content. */
export function renderMail(t: MailTemplate, v: MailVars): { subject: string; body: string; html?: string } {
  const hi = `Hello${v.name ? " " + v.name : ""},\n\n`;
  switch (t) {
    case "verify_email":
      return {
        subject: "Activate your Bastion account",
        body: `${hi}You are registered. Open this link to activate your account:\n${v.link}\n\nValid for 24 hours. Works once.\n`,
        html: activationHtml({ name: v.name, link: v.link ?? "" }),
      };
    case "register_existing":
      return { subject: "Sign-in attempt for your Bastion account", body: `${hi}Someone tried to create a Bastion account with this address. You already have one.\nSign in: ${config.origin}/sign-in\nForgot your password: ${config.origin}/reset\n\nIf this was not you, no action is needed.${SIGN}` };
    case "reset_password":
      return { subject: "Reset your Bastion password", body: `${hi}Use this link to choose a new password:\n${v.link}\n\nThe link is valid for 30 minutes and works once. Completing the reset signs out every session.\nIf you did not ask for this, ignore this message.${SIGN}` };
    case "password_changed":
      return { subject: "Your Bastion password was changed", body: `${hi}The password on your account was changed and every other session was signed out.${notMe(v)}${SIGN}` };
    case "mfa_changed":
      return { subject: "Multi-factor authentication changed", body: `${hi}${v.detail ?? "Your multi-factor settings changed."}${notMe(v)}${SIGN}` };
    case "mfa_lockout":
      return { subject: "Verification paused on your Bastion account", body: `${hi}There were repeated failed verification codes on your account, so code entry is paused for 15 minutes. Your password may be known to someone else.${notMe(v)}${SIGN}` };
    case "passkey_added":
      return { subject: "A passkey was added to your Bastion account", body: `${hi}A passkey named "${v.detail}" was added.${notMe(v)}${SIGN}` };
    case "passkey_removed":
      return { subject: "A passkey was removed from your Bastion account", body: `${hi}The passkey "${v.detail}" was removed.${notMe(v)}${SIGN}` };
    case "recovery_codes_regenerated":
      return { subject: "New recovery codes for your Bastion account", body: `${hi}A new set of ten recovery codes was created. The previous codes no longer work.${notMe(v)}${SIGN}` };
    case "recovery_email_verify":
      return { subject: "Confirm your Bastion recovery email", body: `${hi}Confirm this address as the recovery email for a Bastion account:\n${v.link}\n\nIt is used only for account recovery and security alerts.${SIGN}` };
    case "recovery_email_changed":
      return { subject: "Your Bastion recovery email changed", body: `${hi}${v.detail ?? "The recovery email on your account changed."}${notMe(v)}${SIGN}` };
    case "primary_email_verify":
      return { subject: "Confirm your new Bastion sign-in email", body: `${hi}Confirm this address as the sign-in email for your Bastion account:\n${v.link}${SIGN}` };
    case "primary_email_changed":
      return { subject: "Your Bastion sign-in email changed", body: `${hi}${v.detail ?? "The sign-in email on your account changed."}${notMe(v)}${SIGN}` };
    case "new_signin":
      return { subject: "New sign-in to your Bastion account", body: `${hi}Your account was signed in to from a device or location we have not seen before:\n${v.detail}${notMe(v)}${SIGN}` };
    case "export_ready":
      return { subject: "Your Bastion data export is ready", body: `${hi}Your archive is ready. Download it while signed in:\n${v.link}\n\nThe link is valid for 72 hours and can be used once.${notMe(v)}${SIGN}` };
    case "deletion_scheduled":
      return { subject: "Your Bastion account is scheduled for deletion", body: `${hi}Your account will be deleted on ${v.date}. Every session was signed out.\nTo keep your account, sign in and choose Cancel deletion before then: ${config.origin}/account/privacy${notMe(v)}${SIGN}` };
    case "deletion_cancelled":
      return { subject: "Deletion of your Bastion account was cancelled", body: `${hi}Your account will not be deleted.${notMe(v)}${SIGN}` };
    case "not_me_done":
      return { subject: "Your Bastion account was secured", body: `${hi}Every session was signed out. Follow the password reset email we just sent to regain access.${SIGN}` };
    default: {
      const unreachable: never = t;
      return unreachable;
    }
  }
}
