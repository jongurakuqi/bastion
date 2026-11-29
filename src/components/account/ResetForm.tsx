"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { call } from "./client";
import s from "./account.module.css";

export default function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      if (token) {
        await call("/api/auth/reset", { token, password: String(data.get("password") ?? "") });
        setDone("Password updated. Every session was signed out.");
      } else {
        await call("/api/auth/reset", { email: String(data.get("email") ?? "") });
        setDone("If an account exists for that address, a reset link was sent.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not work.");
    }
  }

  return (
    <form className={s.auth} onSubmit={submit}>
      <h1>{token ? "Choose a new password" : "Reset your password"}</h1>
      {done ? <p className={s.note}>{done}</p> : token ? (
        <label className={s.field}>New password<input name="password" type="password" autoComplete="new-password" required minLength={12} /></label>
      ) : (
        <label className={s.field}>Email<input name="email" type="email" autoComplete="username" required /></label>
      )}
      {error && <p className={s.error}>{error}</p>}
      {!done && <button className={s.btn} type="submit">Continue</button>}
      <p className={s.note}><Link href="/sign-in">Back to sign in</Link></p>
    </form>
  );
}
