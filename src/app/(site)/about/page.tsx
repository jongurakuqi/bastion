import type { Metadata } from "next";
import Link from "next/link";
import CTABand from "@/components/aapex/CTABand";
import SectionHeading from "@/components/aapex/SectionHeading";
import { ABOUT, INSTITUTE, TEAM } from "@/lib/aapex/content";

export const metadata: Metadata = {
  title: "About",
};

export default function AboutPage() {
  return (
    <>
      <section className="aapex-hero-glow border-b border-[var(--aapex-border)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
            About {INSTITUTE.shortName}
          </p>
          <h1 className="aapex-display mt-4 max-w-3xl text-4xl text-[var(--aapex-ink)] sm:text-5xl">
            A transatlantic institute for expression and innovation policy
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--aapex-muted)]">
            {ABOUT.mission}
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <h2 className="aapex-display text-2xl text-[var(--aapex-ink)]">Vision</h2>
            <p className="mt-4 leading-relaxed text-[var(--aapex-muted)]">
              {ABOUT.vision}
            </p>
            <dl className="mt-10 space-y-4 text-sm">
              <div>
                <dt className="text-[var(--aapex-muted)]">Founded</dt>
                <dd className="mt-1 text-[var(--aapex-ink)]">{INSTITUTE.founded}</dd>
              </div>
              <div>
                <dt className="text-[var(--aapex-muted)]">Hubs</dt>
                <dd className="mt-1 text-[var(--aapex-ink)]">{INSTITUTE.headquarters}</dd>
              </div>
              <div>
                <dt className="text-[var(--aapex-muted)]">LinkedIn</dt>
                <dd className="mt-1">
                  <a
                    href={INSTITUTE.linkedIn}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--aapex-ice)] hover:text-[var(--aapex-accent)]"
                  >
                    Company page →
                  </a>
                </dd>
              </div>
            </dl>
          </div>
          <div>
            <h2 className="aapex-display text-2xl text-[var(--aapex-ink)]">Values</h2>
            <ul className="mt-6 space-y-6">
              {ABOUT.values.map((value) => (
                <li key={value.title} className="aapex-card rounded-xl p-5">
                  <h3 className="font-semibold text-[var(--aapex-ink)]">{value.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--aapex-muted)]">
                    {value.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-[var(--aapex-bg-elevated)] py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Leadership"
            title="Team"
            description="Interdisciplinary researchers, lawyers, and technologists working across the Atlantic."
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2">
            {TEAM.map((person) => (
              <article key={person.name} className="aapex-card rounded-2xl p-6">
                <h3 className="aapex-display text-xl text-[var(--aapex-ink)]">
                  {person.name}
                </h3>
                <p className="mt-1 text-sm font-medium text-[var(--aapex-accent)]">
                  {person.role}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[var(--aapex-muted)]">
                  {person.bio}
                </p>
              </article>
            ))}
          </div>
          <p className="mt-10 text-center text-sm text-[var(--aapex-muted)]">
            Hiring?{" "}
            <Link href="/contact" className="text-[var(--aapex-ice)] hover:underline">
              Reach out via contact
            </Link>
            .
          </p>
        </div>
      </section>

      <div className="pb-24 pt-8">
        <CTABand
          title="Support our work"
          description="Fund research, sponsor the Expression Index, or underwrite fellowship slots."
          primaryLabel="Contact development"
          primaryHref="/contact"
        />
      </div>
    </>
  );
}
