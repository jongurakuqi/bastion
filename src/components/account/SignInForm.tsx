"use client";

import { startAuthentication, type PublicKeyCredentialRequestOptionsJSON } from "@simplewebauthn/browser";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { call } from "./client";
import s from "./account.module.css";

export default function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const verified = params.get("verified");

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await call<{ status: string }>("/api/auth/sign-in", { email, password });
      if (result.status === "mfa_required") setMfa(true);
      else router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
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
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code was not accepted.");
    } finally {
      setBusy(false);
    }
  }

  async function passkey() {
    setBusy(true);
    setError(null);
    try {
      const options = await call<{ handle: string; options: PublicKeyCredentialRequestOptionsJSON }>("/api/auth/passkey");
      const response = await startAuthentication({ optionsJSON: options.options });
      await call("/api/auth/passkey", { handle: options.handle, response });
      router.push("/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey sign-in was cancelled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={s.auth} onSubmit={mfa ? submitCode : submitPassword}>
      <h1>Sign in</h1>
      {verified === "1" && <p className={s.note}>Email verified. Sign in to continue.</p>}
      {verified === "0" && <p className={s.error}>That verification link is invalid or has expired.</p>}
      {!mfa ? (
        <>
          <a className={s.btn} href="/api/auth/google">Continue with Google</a>
          <a className={s.btn} href="/api/auth/apple">Continue with Apple</a>
          <label className={s.field}>
            Email
            <input
              type="email"
              name="username"
              autoComplete="username webauthn"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          {email.includes("@") && (
            <label className={s.field}>
              Password
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete="current-password"
                required
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          <label className={s.row}>
            <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
            Show password
          </label>
        </>
      ) : (
        <label className={s.field}>
          Authenticator or recovery code
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            value={code}
            onChange={(e) => {
              const next = e.target.value;
              setCode(next);
              if (/^\d{6}$/.test(next)) e.target.form?.requestSubmit();
            }}
          />
        </label>
      )}
      {error && <p className={s.error}>{error}</p>}
      <button className={s.btn} type="submit" disabled={busy}>
        {mfa ? "Confirm" : "Continue"}
      </button>
      <button className={s.btnGhost} type="button" onClick={() => void passkey()} disabled={busy}>
        Sign in with a passkey
      </button>
      <p className={s.note}>
        <Link href="/register">Create an account</Link>
        {" · "}
        <Link href="/reset">Forgot password</Link>
      </p>
    </form>
  );
}
