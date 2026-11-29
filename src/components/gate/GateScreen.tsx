"use client";

import { startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";

import { call } from "@/components/account/client";

import { GateFooter } from "./GateFooter";
import s from "./gate.module.css";

const GateGlobe = dynamic(() => import("./GateGlobe"), {
  ssr: false,
  loading: () => <div className={s.globe} />,
});

type Step =
  | { kind: "email" }
  | { kind: "register"; email: string }
  | { kind: "signin"; email: string }
  | { kind: "mfa" }
  | { kind: "check" };

type Props = {
  verified: "yes" | "no" | null;
  deleted: boolean;
};

function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function KeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="7.5" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M10.4 12H20M16.8 12v2.4M13.6 12v2.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.3 35.1 26.8 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.6 7.1l6.3 5.3C37.4 38.4 44 33 44 24c0-1.3-.1-2.7-.4-3.5z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.8-3.5.8s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.3 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-.1 2.9-2.2c.7-1 1.2-2.1 1.5-3.2-3.9-1.5-3.8-5.4-3.8-5.2zM14.7 6.6c.6-.8 1.1-1.9.9-3-1 .1-2.1.6-2.8 1.4-.6.7-1.2 1.8-.9 2.9 1.1.1 2.1-.5 2.8-1.3z" />
    </svg>
  );
}

export default function GateScreen({ verified, deleted }: Props) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [providerNote, setProviderNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const banner =
    verified === "yes"
      ? "Email verified. Sign in to continue."
      : verified === "no"
        ? "That verification link is invalid or has expired."
        : deleted
          ? "Deletion is scheduled. Sign in again within 14 days if you want to cancel it."
          : null;

  function fail(err: unknown, fallback: string) {
    setError(err instanceof Error ? err.message : fallback);
  }

  async function passkey() {
    setBusy(true);
    setError(null);
    try {
      const options = await call<{ handle: string; options: PublicKeyCredentialRequestOptionsJSON }>("/api/auth/passkey");
      const response = await startAuthentication({ optionsJSON: options.options });
      await call("/api/auth/passkey", { handle: options.handle, response });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      fail(err, "Passkey sign-in was cancelled.");
    } finally {
      setBusy(false);
    }
  }

  function continueEmail(event: FormEvent) {
    event.preventDefault();
    if (!validEmail(email)) return;
    setError(null);
    setProviderNote(null);
    setStep({ kind: "register", email: email.trim() });
  }

  async function submitRegister(event: FormEvent) {
    event.preventDefault();
    if (step.kind !== "register") return;
    setBusy(true);
    setError(null);
    try {
      await call("/api/auth/register", { name: name.trim(), email: step.email, password });
      setStep({ kind: "check" });
    } catch (err) {
      fail(err, "Registration failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitSignIn(event: FormEvent) {
    event.preventDefault();
    if (step.kind !== "signin") return;
    setBusy(true);
    setError(null);
    try {
      const result = await call<{ status: string }>("/api/auth/sign-in", { email: step.email, password });
      if (result.status === "mfa_required") setStep({ kind: "mfa" });
      else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err) {
      fail(err, "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await call("/api/auth/mfa", { code });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      fail(err, "That code was not accepted.");
    } finally {
      setBusy(false);
    }
  }

  let form: ReactNode;
  switch (step.kind) {
    case "email":
      form = (
        <form className={s.stack} onSubmit={continueEmail}>
          <button className={s.btn} type="button" onClick={() => void passkey()} disabled={busy}>
            <KeyIcon />
            Continue with passkey
          </button>
          <button
            className={s.btn}
            type="button"
            disabled={busy}
            onClick={() => setProviderNote("Google sign-in is not connected. Use your work email or a passkey.")}
          >
            <GoogleIcon />
            Continue with Google
          </button>
          <button
            className={s.btn}
            type="button"
            disabled={busy}
            onClick={() => setProviderNote("Apple sign-in is not connected. Use your work email or a passkey.")}
          >
            <AppleIcon />
            Continue with Apple
          </button>
          <div className={s.or}>or</div>
          <label className={s.email}>
            <span>Work email</span>
            <input
              type="email"
              name="username"
              autoComplete="username webauthn"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@institution.org"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <button className={`${s.btn} ${s.continue}`} type="submit" disabled={!validEmail(email) || busy}>
            Continue
          </button>
        </form>
      );
      break;
    case "register":
      form = (
        <form className={s.stack} onSubmit={submitRegister}>
          <p className={s.note}>Create an account for {step.email}</p>
          <label className={s.field}>
            <span>Name</span>
            <input name="name" autoComplete="name" required minLength={1} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className={s.field}>
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <p className={s.note}>At least 12 characters. A known-breached password is rejected.</p>
          <button className={s.btn} type="submit" disabled={busy}>
            Create account
          </button>
          <button
            className={`${s.linkish} ${s.back}`}
            type="button"
            onClick={() => {
              setError(null);
              setStep({ kind: "signin", email: step.email });
            }}
          >
            Already have an account? Sign in
          </button>
        </form>
      );
      break;
    case "signin":
      form = (
        <form className={s.stack} onSubmit={submitSignIn}>
          <p className={s.note}>Sign in as {step.email}</p>
          <label className={s.field}>
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <button className={s.btn} type="submit" disabled={busy}>
            Sign in
          </button>
          <p className={s.note}>
            <Link href="/reset">Forgot password</Link>
          </p>
          <button
            className={`${s.linkish} ${s.back}`}
            type="button"
            onClick={() => {
              setError(null);
              setStep({ kind: "register", email: step.email });
            }}
          >
            New here? Create an account
          </button>
        </form>
      );
      break;
    case "mfa":
      form = (
        <form className={s.stack} onSubmit={submitCode}>
          <p className={s.note}>Enter the authenticator code or a recovery code.</p>
          <label className={s.field}>
            <span>Code</span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(event) => {
                const next = event.target.value;
                setCode(next);
                if (/^\d{6}$/.test(next)) event.currentTarget.form?.requestSubmit();
              }}
            />
          </label>
          <button className={s.btn} type="submit" disabled={busy}>
            Confirm
          </button>
          <button className={`${s.linkish} ${s.back}`} type="button" onClick={() => void passkey()} disabled={busy}>
            Use a passkey instead
          </button>
        </form>
      );
      break;
    case "check":
      form = (
        <div className={s.stack}>
          <p className={s.note}>
            You are registered. Check your email and open the link to activate your account. The link is valid for 24 hours and works once.
          </p>
          <button
            className={s.btn}
            type="button"
            onClick={() => {
              setPassword("");
              setStep({ kind: "signin", email: email.trim() });
            }}
          >
            Back to sign in
          </button>
        </div>
      );
      break;
    default: {
      const unreachable: never = step;
      form = unreachable;
    }
  }

  return (
    <div className={s.page}>
      <main className={s.main}>
        <div className={s.copy}>
          <p className={s.mark}>BASTION</p>
          <h1 className={s.h1}>
            Rehearse
            <br />
            now.
          </h1>
          {banner && <p className={verified === "no" ? s.error : s.note}>{banner}</p>}
          {form}
          {providerNote && <p className={s.note}>{providerNote}</p>}
          {error && <p className={s.error}>{error}</p>}
          <p className={s.legal}>
            By continuing, you agree to Bastion&apos;s <Link href="/terms">Terms of Service</Link>,{" "}
            <Link href="/privacy">Privacy Policy</Link> and <Link href="/cookies">Cookie Use</Link>.
          </p>
        </div>
        <GateGlobe />
      </main>
      <GateFooter />
    </div>
  );
}
