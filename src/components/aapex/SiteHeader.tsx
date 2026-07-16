"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { INSTITUTE, NAV_LINKS } from "@/lib/aapex/content";

export default function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--aapex-border)] bg-[rgba(6,13,24,0.92)] backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" className="group flex min-w-0 items-center gap-3">
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--aapex-accent-soft)] text-sm font-bold text-[var(--aapex-accent)]"
            aria-hidden
          >
            AX
          </span>
          <span className="min-w-0 leading-tight">
            <span className="aapex-display block truncate text-lg text-[var(--aapex-ink)]">
              {INSTITUTE.shortName}
            </span>
            <span className="hidden truncate text-[11px] text-[var(--aapex-muted)] sm:block">
              {INSTITUTE.tagline}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-[var(--aapex-accent-soft)] text-[var(--aapex-accent)]"
                    : "text-[var(--aapex-muted)] hover:text-[var(--aapex-ink)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/console"
            className="text-sm text-[var(--aapex-muted)] transition-colors hover:text-[var(--aapex-ice)]"
          >
            Data console
          </Link>
          <Link
            href="/contact"
            className="aapex-btn-primary rounded-lg px-4 py-2 text-sm"
          >
            Work with us
          </Link>
        </div>

        <button
          type="button"
          className="rounded-md border border-[var(--aapex-border)] px-3 py-2 text-sm text-[var(--aapex-ink)] md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open ? (
        <nav
          id="mobile-nav"
          className="border-t border-[var(--aapex-border)] px-5 py-4 md:hidden"
          aria-label="Mobile"
        >
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="block rounded-md px-3 py-2 text-[var(--aapex-ink)]"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/console"
                className="block rounded-md px-3 py-2 text-[var(--aapex-muted)]"
                onClick={() => setOpen(false)}
              >
                Data console
              </Link>
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
