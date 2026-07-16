"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import StellarLogo from "@/components/StellarLogo";
import SpaceBackdrop from "@/components/SpaceBackdrop";
import {
  readConsoleAccess,
  writeConsoleAccess,
  type ConsoleAccessRecord,
} from "@/lib/console-access";

type Tab = "login" | "register";

type Props = {
  children: React.ReactNode;
};

export default function ConsoleAccessGate({ children }: Props) {
  const [ready, setReady] = useState(false);
  const [access, setAccess] = useState<ConsoleAccessRecord | null>(null);
  const [tab, setTab] = useState<Tab>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [callsign, setCallsign] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const gateRef = useRef<HTMLDivElement>(null);
  const reducedRef = useRef(false);

  useEffect(() => {
    setAccess(readConsoleAccess());
    setReady(true);
    reducedRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (!ready || access || reducedRef.current) return;
    const el = gateRef.current;
    if (!el) return;

    let raf = 0;
    let tx = 0.5;
    let ty = 0.5;
    let sx = 0.5;
    let sy = 0.5;

    const onMove = (e: PointerEvent) => {
      tx = e.clientX / window.innerWidth;
      ty = e.clientY / window.innerHeight;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const tick = () => {
      sx += (tx - sx) * 0.08;
      sy += (ty - sy) * 0.08;
      el.style.setProperty("--gate-x", (sx - 0.5).toFixed(4));
      el.style.setProperty("--gate-y", (sy - 0.5).toFixed(4));
      if (Math.abs(tx - sx) > 0.0008 || Math.abs(ty - sy) > 0.0008) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [ready, access]);

  if (!ready) {
    return (
      <div className="console-gate" aria-busy="true">
        <SpaceBackdrop intensity="immersive" />
        <div className="console-gate-stage">
          <StellarLogo size={22} className="text-[var(--accent)]" />
          <p className="console-gate-status">INITIALIZING…</p>
        </div>
      </div>
    );
  }

  if (access) return <>{children}</>;

  const enter = (mode: ConsoleAccessRecord["mode"]) => {
    const trimmed = email.trim().toLowerCase();
    if (mode !== "guest") {
      if (!trimmed || !trimmed.includes("@")) {
        setError("Valid work email required.");
        return;
      }
      if (password.trim().length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (mode === "register" && callsign.trim().length < 2) {
        setError("Callsign required.");
        return;
      }
    }
    writeConsoleAccess({
      email: mode === "guest" ? "guest@stellar.local" : trimmed,
      mode,
      at: new Date().toISOString(),
    });
    setAccess({
      email: mode === "guest" ? "guest@stellar.local" : trimmed,
      mode,
      at: new Date().toISOString(),
    });
  };

  return (
    <div
      ref={gateRef}
      className={`console-gate ${focused ? "is-focused" : ""}`}
      style={{ "--gate-x": "0", "--gate-y": "0" } as React.CSSProperties}
    >
      <SpaceBackdrop intensity="immersive" />
      <div className="console-gate-scanline" aria-hidden />

      <div className="console-gate-stage">
        <header className="console-gate-hero">
          <StellarLogo size={36} className="console-gate-logo text-[var(--accent)]" />
          <p className="console-gate-tagline">{BRAND.tagline}</p>
        </header>

        <div className="console-gate-modes" role="tablist" aria-label="Access mode">
          <span
            className="console-gate-mode-ink"
            data-tab={tab}
            aria-hidden
          />
          <button
            type="button"
            role="tab"
            aria-selected={tab === "login"}
            className={`console-gate-mode ${tab === "login" ? "is-active" : ""}`}
            onClick={() => {
              setTab("login");
              setError(null);
            }}
          >
            Log in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "register"}
            className={`console-gate-mode ${tab === "register" ? "is-active" : ""}`}
            onClick={() => {
              setTab("register");
              setError(null);
            }}
          >
            Create account
          </button>
        </div>

        <form
          className="console-gate-form"
          onSubmit={(e) => {
            e.preventDefault();
            enter(tab === "login" ? "login" : "register");
          }}
        >
          {tab === "register" && (
            <label className="console-gate-field console-gate-field-enter">
              <span>Callsign</span>
              <input
                type="text"
                autoComplete="nickname"
                spellCheck={false}
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="AURORA-4"
                maxLength={24}
              />
            </label>
          )}
          <label className="console-gate-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="name@organization.com"
            />
          </label>
          <label className="console-gate-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete={tab === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="••••••••"
            />
          </label>

          {error && (
            <p className="console-gate-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="console-gate-submit">
            {tab === "login" ? "Enter console" : "Create account"}
          </button>
        </form>

        <div className="console-gate-foot">
          <button type="button" className="console-gate-skip" onClick={() => enter("guest")}>
            Skip → open globe console
          </button>
        </div>
      </div>
    </div>
  );
}
