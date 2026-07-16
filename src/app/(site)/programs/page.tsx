import type { Metadata } from "next";
import CTABand from "@/components/aapex/CTABand";
import ProgramCard from "@/components/aapex/ProgramCard";
import SectionHeading from "@/components/aapex/SectionHeading";
import { PROGRAMS } from "@/lib/aapex/content";

export const metadata: Metadata = {
  title: "Programs",
};

export default function ProgramsPage() {
  return (
    <>
      <section className="aapex-hero-glow border-b border-[var(--aapex-border)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
            Programs
          </p>
          <h1 className="aapex-display mt-4 max-w-3xl text-4xl text-[var(--aapex-ink)] sm:text-5xl">
            Instruments that move from paper to practice
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--aapex-muted)]">
            Indices, fellowships, labs, and briefings—each designed with uptake pathways for
            policymakers and civil society.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
        <SectionHeading
          eyebrow="Initiatives"
          title="Flagship & ongoing programs"
        />
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {PROGRAMS.map((program) => (
            <ProgramCard key={program.slug} program={program} />
          ))}
        </div>
      </section>

      <section className="border-t border-[var(--aapex-border)] bg-[var(--aapex-bg-elevated)] py-16">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <h2 className="aapex-display text-2xl text-[var(--aapex-ink)]">
            Fellowship timeline
          </h2>
          <ol className="mt-10 space-y-6 text-left text-sm text-[var(--aapex-muted)]">
            <li className="flex gap-4">
              <span className="font-mono text-[var(--aapex-accent)]">Q1</span>
              <span>
                Applications reviewed on a rolling basis; interdisciplinary cohorts of
                eight fellows.
              </span>
            </li>
            <li className="flex gap-4">
              <span className="font-mono text-[var(--aapex-accent)]">Q2</span>
              <span>Policy lab sprints with regulators and platform integrity teams.</span>
            </li>
            <li className="flex gap-4">
              <span className="font-mono text-[var(--aapex-accent)]">Q3</span>
              <span>Atlantic Briefings and capstone publication at index launch.</span>
            </li>
            <li className="flex gap-4">
              <span className="font-mono text-[var(--aapex-accent)]">Q4</span>
              <span>Alumni network convening and grantee handoff to partner hubs.</span>
            </li>
          </ol>
        </div>
      </section>

      <div className="pb-24 pt-16">
        <CTABand
          title="Apply to the APEX Fellowship"
          description="Scholars, journalists, and technologists: tell us what you want to build in twelve months."
          primaryLabel="Start application"
          primaryHref="/contact"
        />
      </div>
    </>
  );
}
