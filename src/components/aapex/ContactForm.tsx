"use client";

import { useState } from "react";
import { INSTITUTE } from "@/lib/aapex/content";

export default function ContactForm() {
  const [sent, setSent] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSent(true);
  }

  if (sent) {
    return (
      <div className="aapex-card rounded-2xl p-8 text-center">
        <p className="aapex-display text-2xl text-[var(--aapex-ink)]">
          Thank you — we&apos;ll be in touch.
        </p>
        <p className="mt-3 text-sm text-[var(--aapex-muted)]">
          For urgent press inquiries, email{" "}
          <a
            href={`mailto:${INSTITUTE.press}`}
            className="text-[var(--aapex-ice)] hover:underline"
          >
            {INSTITUTE.press}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="aapex-card space-y-5 rounded-2xl p-6 sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-[var(--aapex-muted)]">Name</span>
          <input
            required
            name="name"
            className="mt-2 w-full rounded-lg border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-2.5 text-[var(--aapex-ink)] outline-none focus:border-[var(--aapex-ice)]"
          />
        </label>
        <label className="block text-sm">
          <span className="text-[var(--aapex-muted)]">Email</span>
          <input
            required
            type="email"
            name="email"
            className="mt-2 w-full rounded-lg border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-2.5 text-[var(--aapex-ink)] outline-none focus:border-[var(--aapex-ice)]"
          />
        </label>
      </div>
      <label className="block text-sm">
        <span className="text-[var(--aapex-muted)]">Organization</span>
        <input
          name="org"
          className="mt-2 w-full rounded-lg border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-2.5 text-[var(--aapex-ink)] outline-none focus:border-[var(--aapex-ice)]"
        />
      </label>
      <label className="block text-sm">
        <span className="text-[var(--aapex-muted)]">Interest</span>
        <select
          name="interest"
          className="mt-2 w-full rounded-lg border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-2.5 text-[var(--aapex-ink)] outline-none focus:border-[var(--aapex-ice)]"
        >
          <option>Research collaboration</option>
          <option>Fellowship application</option>
          <option>Atlantic Briefing</option>
          <option>Press / media</option>
          <option>General inquiry</option>
        </select>
      </label>
      <label className="block text-sm">
        <span className="text-[var(--aapex-muted)]">Message</span>
        <textarea
          required
          name="message"
          rows={5}
          className="mt-2 w-full resize-y rounded-lg border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-2.5 text-[var(--aapex-ink)] outline-none focus:border-[var(--aapex-ice)]"
        />
      </label>
      <button type="submit" className="aapex-btn-primary w-full rounded-lg py-3 text-sm sm:w-auto sm:px-8">
        Send message
      </button>
      <p className="text-xs text-[var(--aapex-muted)]">
        This demo form acknowledges locally. Wire to your CRM or{" "}
        <a href={`mailto:${INSTITUTE.email}`} className="text-[var(--aapex-ice)]">
          {INSTITUTE.email}
        </a>{" "}
        for production.
      </p>
    </form>
  );
}
