import type { Metadata } from "next";
import CTABand from "@/components/aapex/CTABand";
import PillarCard from "@/components/aapex/PillarCard";
import SectionHeading from "@/components/aapex/SectionHeading";
import { PILLARS } from "@/lib/aapex/content";

export const metadata: Metadata = {
  title: "Research",
};

const METHODS = [
  {
    title: "Open methods",
    body: "Every index and model ships with codebooks, sensitivity analyses, and replication packages.",
  },
  {
    title: "Adversarial review",
    body: "Internal red teams stress-test policy options before public release.",
  },
  {
    title: "Stakeholder loops",
    body: "Civil society, industry, and government advisers critique drafts under Chatham House rules.",
  },
] as const;

const TRACKS = [
  "Court-adjudicated falsity at platform scale",
  "Campus speech and research security",
  "EU Digital Services Act implementation",
  "U.S. Section 230 reform scenarios",
  "AI transparency and audit rights",
  "Cross-border journalist safety",
  "Election-period information integrity",
  "Open-source research governance",
  "Competition in generative AI markets",
  "Children's privacy and expression",
  "Whistleblower protections in tech",
  "NATO-adjacent critical infrastructure speech",
] as const;

export default function ResearchPage() {
  return (
    <>
      <section className="aapex-hero-glow border-b border-[var(--aapex-border)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
            Research
          </p>
          <h1 className="aapex-display mt-4 max-w-3xl text-4xl text-[var(--aapex-ink)] sm:text-5xl">
            Rigorous inquiry for a contested information age
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--aapex-muted)]">
            We study how law, markets, and culture shape expression—and how innovation policy
            can protect democracy without freezing invention.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <SectionHeading eyebrow="Pillars" title="Four research pillars" />
        <div className="mt-12 grid gap-6 sm:grid-cols-2">
          {PILLARS.map((pillar) => (
            <PillarCard key={pillar.id} pillar={pillar} />
          ))}
        </div>
      </section>

      <section className="bg-[var(--aapex-bg-elevated)] py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Active tracks"
            title="Current research tracks"
            description="A non-exhaustive list of work underway in 2026."
          />
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TRACKS.map((track) => (
              <li
                key={track}
                className="flex items-start gap-3 rounded-xl border border-[var(--aapex-border)] bg-[var(--aapex-bg)] px-4 py-3 text-sm text-[var(--aapex-ink)]"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--aapex-ice)]" />
                {track}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <SectionHeading eyebrow="How we work" title="Methods" />
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {METHODS.map((m) => (
            <article key={m.title} className="aapex-card rounded-2xl p-6">
              <h3 className="font-semibold text-[var(--aapex-ink)]">{m.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--aapex-muted)]">
                {m.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <div className="pb-24">
        <CTABand
          title="Request a research memo"
          description="Legislative offices and foundations can commission rapid-turn analysis on expression and innovation topics."
          primaryLabel="Contact research desk"
          primaryHref="/contact"
          secondaryLabel="Read publications"
          secondaryHref="/publications"
        />
      </div>
    </>
  );
}
