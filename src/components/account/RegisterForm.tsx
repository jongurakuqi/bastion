"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { call } from "./client";
import s from "./account.module.css";

export default function RegisterForm() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const data = new FormData(event.currentTarget);
    try {
      await call("/api/auth/register", {
        name: String(data.get("name") ?? ""),
        email: String(data.get("email") ?? ""),
        password: String(data.get("password") ?? ""),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    }
  }

  if (done) {
    return (
      <div className={s.auth}>
        <h1>Check your email</h1>
        <p className={s.note}>You are registered. Check your email and open the link to activate your account. The link is valid for 24 hours and works once.</p>
        <Link href="/sign-in">Back to sign in</Link>
      </div>
    );
  }

  return (
    <form className={s.auth} onSubmit={submit}>
      <h1>Create your account</h1>
      <label className={s.field}>Name<input name="name" autoComplete="name" required minLength={1} /></label>
      <label className={s.field}>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label className={s.field}>Password<input name="password" type="password" autoComplete="new-password" required minLength={12} /></label>
      <p className={s.note}>At least 12 characters. A known-breached password is rejected.</p>
      {error && <p className={s.error}>{error}</p>}
      <button className={s.btn} type="submit">Create account</button>
      <p className={s.note}><Link href="/sign-in">Already have an account</Link></p>
    </form>
  );
}
