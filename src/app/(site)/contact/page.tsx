import type { Metadata } from "next";
import ContactForm from "@/components/aapex/ContactForm";
import { INSTITUTE } from "@/lib/aapex/content";

export const metadata: Metadata = {
  title: "Contact",
};

export default function ContactPage() {
  return (
    <>
      <section className="aapex-hero-glow border-b border-[var(--aapex-border)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
            Contact
          </p>
          <h1 className="aapex-display mt-4 text-4xl text-[var(--aapex-ink)] sm:text-5xl">
            Work with {INSTITUTE.shortName}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[var(--aapex-muted)]">
            Research partnerships, press, fellowships, and briefing requests.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-8">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              General
            </h2>
            <a
              href={`mailto:${INSTITUTE.email}`}
              className="mt-2 block text-lg text-[var(--aapex-ink)] hover:text-[var(--aapex-accent)]"
            >
              {INSTITUTE.email}
            </a>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              Press
            </h2>
            <a
              href={`mailto:${INSTITUTE.press}`}
              className="mt-2 block text-lg text-[var(--aapex-ink)] hover:text-[var(--aapex-accent)]"
            >
              {INSTITUTE.press}
            </a>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              Offices
            </h2>
            <p className="mt-2 leading-relaxed text-[var(--aapex-muted)]">
              {INSTITUTE.headquarters}
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--aapex-ice)]">
              LinkedIn
            </h2>
            <a
              href={INSTITUTE.linkedIn}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[var(--aapex-ice)] hover:text-[var(--aapex-accent)]"
            >
              Follow {INSTITUTE.shortName} →
            </a>
          </div>
        </div>
        <ContactForm />
      </section>
    </>
  );
}
