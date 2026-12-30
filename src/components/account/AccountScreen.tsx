"use client";

import { startRegistration, type PublicKeyCredentialCreationOptionsJSON } from "@simplewebauthn/browser";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { AppHeader, ThemeToggle } from "@/components/brand";
import { LOCALES, REGIONS } from "@/components/account/regions";

import s from "./account.module.css";
import { call } from "./client";

type Profile = {
  displayName: string;
  region: string;
  language: string;
  address: string | null;
  primaryEmail: { address: string; verified: boolean } | null;
  status: string;
};
type Session = { id: string; current: boolean; browser: string | null; os: string | null; city: string | null; country: string | null; lastActiveAt: string };
type Overview = {
  profile: Profile;
  security: {
    recoveryEmail: { masked: string; verified: boolean } | null;
    totp: boolean;
    passkeys: { id: string; name: string }[];
    recoveryCodes: { unused: number; total: number };
    checkup: { completed: number; mfa: boolean; recoveryEmail: boolean; passkey: boolean; emailVerified: boolean };
    sessions: Session[];
    strongestFactor: string;
    hasPassword: boolean;
  };
  deletion: { scheduled: boolean; executesAt: string | null };
  export: { state: string; expiresAt: string | null };
};

type Section = "home" | "personal" | "security" | "privacy";

const ROWS: { href: string; label: string; detail: string }[] = [
  { href: "/account/operator", label: "Call sign", detail: "Name on this console" },
  { href: "/account/security", label: "Keys", detail: "Sign-in, authenticator, passkeys" },
  { href: "/account/privacy", label: "File", detail: "A copy of this account, or deletion" },
  { href: "/account/touch", label: "Touch", detail: "Touch and sensation lab" },
];

function countryName(code: string): string {
  return REGIONS.flatMap((g) => g.countries).find((c) => c.code === code)?.name ?? code;
}

function monogram(name: string): string {
  const trimmed = name.trim();
  return trimmed ? trimmed.slice(0, 1).toUpperCase() : "B";
}

export default function AccountScreen({ section, initial }: { section: Section; initial: Overview | null }) {
  const router = useRouter();
  const [data, setData] = useState<Overview | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [regionOpen, setRegionOpen] = useState(false);
  const [name, setName] = useState(initial?.profile.displayName ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [ack, setAck] = useState(false);

  async function load() {
    try {
      const next = await call<Overview>("/api/account/me");
      setData(next);
      setName(next.profile.displayName);
    } catch {
      router.replace("/");
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
    // load redirects when the session is missing; it is intentionally run once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(task: () => Promise<void>) {
    setError(null);
    setNotice(null);
    try {
      await task();
      await load();
    } catch (err) {
      const message = err instanceof Error ? err.message : "That did not work.";
      if (message.includes("Confirm it is you")) {
        setNotice(
          data?.security.hasPassword === false
            ? "Sign in with Google or Apple again to confirm, then try again."
            : "Enter your password below to confirm, then try again.",
        );
      }
      setError(message);
    }
  }

  async function confirmIdentity() {
    await run(async () => {
      await call("/api/account/step-up", data?.security.strongestFactor === "password" ? { method: "password", password } : { method: "code", code: password });
      setPassword("");
      setNotice("Confirmed for the next 5 minutes.");
    });
  }

  async function signOut() {
    await call("/api/auth/sign-out", {});
    router.push("/");
  }

  if (!data) {
    return (
      <div className={s.shell}>
        <p className={s.note} style={{ padding: 48 }}>Loading your account.</p>
      </div>
    );
  }

  const done = data.security.checkup.completed;
  const providerOnly = data.security.hasPassword === false && data.security.strongestFactor === "password";
  const email = data.profile.primaryEmail;
  const language = LOCALES.find((l) => l.code === data.profile.language)?.label ?? data.profile.language;
  const title = section === "personal" ? "Call sign" : section === "security" ? "Keys" : section === "privacy" ? "File" : "Account";

  return (
    <div className={s.shell}>
      <AppHeader section="Account" right={<ThemeToggle />} />
      <div className={s.column}>
        {section === "home" ? (
          <h1 className={s.pageTitle}>Account</h1>
        ) : (
          <>
            <Link className={s.back} href="/account">Account</Link>
            <h1 className={s.pageTitle}>{title}</h1>
          </>
        )}

        {error && <p className={s.error}>{error}</p>}
        {notice && <p className={s.note}>{notice}</p>}

        {section === "home" && (
          <>
            <div className={s.who}>
              <div className={s.avatar} aria-hidden="true">{monogram(data.profile.displayName)}</div>
              <div>
                <div className={s.whoName}>{data.profile.displayName}</div>
                <div className={s.whoMail}>{email?.address ?? "No email on this account"}</div>
              </div>
            </div>
            <div className={s.list}>
              {ROWS.map((row) => (
                <Link key={row.href} className={s.rowLink} href={row.href}>
                  <span>
                    <span className={s.rowLabel}>{row.label}</span>
                    <span className={s.rowDetail}>{row.detail}</span>
                  </span>
                  <span className={s.chev} aria-hidden="true">›</span>
                </Link>
              ))}
              <button className={s.rowLink} type="button" onClick={() => void signOut()}>
                <span className={s.rowLabel}>Sign out</span>
              </button>
            </div>
          </>
        )}

        {section === "personal" && !regionOpen && (
          <>
            <label className={s.field}>
              Name
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </label>
            <button className={s.save} type="button" onClick={() => void run(async () => { await call("/api/account/profile", { displayName: name }); setNotice("Saved."); })}>Save</button>
            <div className={s.group}>
              <h2>Email</h2>
              <p className={s.note}>{email?.address ?? "None"}{email ? (email.verified ? " · Verified" : " · Not verified") : ""}</p>
            </div>
            <button className={s.rowLink} type="button" onClick={() => setRegionOpen(true)}>
              <span>
                <span className={s.rowLabel}>Station</span>
                <span className={s.rowDetail}>{countryName(data.profile.region)} · {language}</span>
              </span>
              <span className={s.chev} aria-hidden="true">›</span>
            </button>
            <p className={s.note}>Station sets language, dates and numbers on this console. The account stays in the EU.</p>
          </>
        )}

        {section === "personal" && regionOpen && (
          <div className={s.group}>
            <h2>Station</h2>
            <p className={s.note}>Choosing a station sets language, dates and numbers. Your account stays in the EU.</p>
            {REGIONS.map((group) => (
              <div key={group.id}>
                <p className={s.kicker}>{group.name}</p>
                {group.countries.map((c) => (
                  <button key={c.code} type="button" className={s.country} onClick={() => void run(async () => { await call("/api/account/profile", { region: c.code, language: c.languages[0] }); setRegionOpen(false); })}>
                    <span>{c.name}</span>
                    {c.code === data.profile.region ? <span className={s.rowDetail}>Current</span> : null}
                  </button>
                ))}
              </div>
            ))}
            <button className={s.textBtn} type="button" onClick={() => setRegionOpen(false)}>Back</button>
          </div>
        )}

        {section === "security" && (
          <>
            <div className={s.group}>
              <h2>Keys check</h2>
              <p className={s.note}>{done} of 4 completed</p>
              <div className={s.bar}><span style={{ width: `${(done / 4) * 100}%` }} /></div>
              <p className={s.note}>Email verified: {data.security.checkup.emailVerified ? "yes" : "no"}. Authenticator: {data.security.checkup.mfa ? "yes" : "no"}. Passkey: {data.security.checkup.passkey ? "yes" : "no"}. Recovery email: {data.security.checkup.recoveryEmail ? "yes" : "no"}.</p>
            </div>
            <div className={s.group}>
              <h2>Confirm this console</h2>
              <p className={s.note}>
                {providerOnly
                  ? "Sensitive changes need a fresh confirmation. Sign in with Google or Apple again. That confirmation lasts 5 minutes."
                  : "Sensitive changes need a fresh confirmation, valid for 5 minutes. Use your password, or a 6-digit authenticator code if that is your strongest method."}
              </p>
              {providerOnly ? (
                <div className={s.actions}>
                  <a className={s.textBtn} href="/api/auth/google">Continue with Google</a>
                  <a className={s.textBtn} href="/api/auth/apple">Continue with Apple</a>
                </div>
              ) : (
                <>
                  <label className={s.field}>Password or code
                    <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </label>
                  <button className={s.save} type="button" onClick={() => void confirmIdentity()}>Confirm</button>
                </>
              )}
            </div>
            <div className={s.group}>
              <h2>Authenticator</h2>
              {secret && <p className={s.note}>Setup key: {secret}. Add it in your authenticator, then enter the 6-digit code above and press confirm setup.</p>}
              <div className={s.actions}>
                <button className={s.textBtn} type="button" onClick={() => void run(async () => { const r = await call<{ secret: string; uri: string }>("/api/account/security", { action: "totp_begin" }); setSecret(r.secret); })}>Start setup</button>
                <button className={s.textBtn} type="button" onClick={() => void run(async () => { const r = await call<{ recoveryCodes: string[] | null }>("/api/account/security", { action: "totp_confirm", code: password }); setCodes(r.recoveryCodes); setSecret(null); })}>Confirm setup</button>
              </div>
            </div>
            <div className={s.group}>
              <h2>Passkeys</h2>
              {data.security.passkeys.map((p) => (
                <div key={p.id} className={s.session}>
                  <span>{p.name}</span>
                  <button className={s.textBtn} type="button" onClick={() => void run(() => call("/api/account/actions", { action: "passkey_remove", id: p.id }).then(() => undefined))}>Remove</button>
                </div>
              ))}
              <button className={s.save} type="button" onClick={() => void run(async () => {
                const start = await call<{ handle: string; options: PublicKeyCredentialCreationOptionsJSON }>("/api/account/actions", { action: "passkey_options" });
                const response = await startRegistration({ optionsJSON: start.options });
                const saved = await call<{ recoveryCodes: string[] | null }>("/api/account/actions", { action: "passkey_register", handle: start.handle, name: "This device", response });
                if (saved.recoveryCodes) setCodes(saved.recoveryCodes);
                setNotice("Passkey added.");
              })}>Add a passkey</button>
            </div>
            {codes && (
              <div className={s.group}>
                <h2>Recovery codes</h2>
                <p className={s.note}>Save these now. Each works once. They will not be shown again.</p>
                <div className={s.codes}>{codes.map((c) => <span key={c}>{c}</span>)}</div>
                <label className={s.actions}><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> I have saved these codes</label>
                <button className={s.save} type="button" disabled={!ack} onClick={() => { setCodes(null); setAck(false); }}>Done</button>
              </div>
            )}
            <div className={s.group}>
              <h2>Consoles signed in</h2>
              {data.security.sessions.map((session) => (
                <div key={session.id} className={s.session}>
                  <span>{[session.browser, session.os].filter(Boolean).join(" on ") || "Unknown device"}{session.city ? `, ${session.city}` : ""} {session.current && <span className={s.badge}>This console</span>}</span>
                  {!session.current && <button className={s.textBtn} type="button" onClick={() => void run(() => call("/api/account/security", { action: "revoke", sessionId: session.id }).then(() => undefined))}>Sign out</button>}
                </div>
              ))}
              <button className={s.textBtn} type="button" onClick={() => void run(() => call("/api/account/security", { action: "revoke_others" }).then(() => undefined))}>Sign out of all others</button>
            </div>
          </>
        )}

        {section === "privacy" && (
          <>
            <div className={s.group}>
              <h2>Your copy</h2>
              <p className={s.note}>Request a copy of your account. The link is single use and expires in 72 hours. One request per day. Export state: {data.export.state}.</p>
              <button className={s.save} type="button" onClick={() => void run(async () => { await call("/api/account/actions", { action: "export" }); setNotice("Export requested. Check your email when it is ready."); })}>Request a copy</button>
            </div>
            <div className={s.group}>
              <h2>Delete this account</h2>
              {data.deletion.scheduled ? (
                <>
                  <p className={s.note}>Deletion is scheduled for {data.deletion.executesAt}. You can cancel it until then.</p>
                  <button className={s.save} type="button" onClick={() => void run(async () => { await call("/api/account/actions", { action: "cancel_delete" }); setNotice("Deletion cancelled."); })}>Cancel deletion</button>
                </>
              ) : (
                <>
                  <p className={s.note}>Deletion waits 14 days. You can cancel until then by signing in again. This signs you out immediately.</p>
                  <label className={s.field}>Type DELETE to confirm
                    <input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
                  </label>
                  <div className={s.actions}>
                    <button className={s.textBtn} type="button" onClick={() => router.push("/account")}>Keep this account</button>
                    <button className={s.save} type="button" disabled={confirm !== "DELETE"} onClick={() => void run(async () => { await call("/api/account/actions", { action: "delete", confirm: "DELETE" }); router.push("/?deleted=1"); })}>Delete account</button>
                  </div>
                </>
              )}
            </div>
            <div className={s.group}>
              <h2>Console interface</h2>
              <button className={s.textBtn} type="button" onClick={() => { window.localStorage.removeItem("bastion.prefs.v1"); window.localStorage.removeItem("bx.theme"); setNotice("Interface reset. Reload to see the defaults."); }}>Reset interface to defaults</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
