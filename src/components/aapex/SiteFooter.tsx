import Link from "next/link";
import { INSTITUTE, NAV_LINKS } from "@/lib/aapex/content";

export default function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-[var(--aapex-border)] bg-[var(--aapex-bg-elevated)]">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="aapex-display text-2xl text-[var(--aapex-ink)]">
              {INSTITUTE.shortName}
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--aapex-muted)]">
              {INSTITUTE.legalName}. Research and advocacy on free expression and
              innovation policy across the Atlantic community.
            </p>
            <p className="mt-4 text-sm text-[var(--aapex-muted)]">
              {INSTITUTE.headquarters}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              Explore
            </p>
            <ul className="mt-4 space-y-2">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-[var(--aapex-muted)] transition-colors hover:text-[var(--aapex-ink)]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              Connect
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[var(--aapex-muted)]">
              <li>
                <a
                  href={`mailto:${INSTITUTE.email}`}
                  className="hover:text-[var(--aapex-ink)]"
                >
                  {INSTITUTE.email}
                </a>
              </li>
              <li>
                <a
                  href={INSTITUTE.linkedIn}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[var(--aapex-ink)]"
                >
                  LinkedIn
                </a>
              </li>
              <li>
                <Link href="/console" className="hover:text-[var(--aapex-ink)]">
                  Bastion console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="aapex-divider mt-12" />
        <p className="mt-6 text-xs text-[var(--aapex-muted)]">
          © {year} {INSTITUTE.shortName}. All rights reserved. Founded {INSTITUTE.founded}.
        </p>
      </div>
    </footer>
  );
}
