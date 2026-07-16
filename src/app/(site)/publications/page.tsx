import type { Metadata } from "next";
import CTABand from "@/components/aapex/CTABand";
import PublicationCard from "@/components/aapex/PublicationCard";
import SectionHeading from "@/components/aapex/SectionHeading";
import { PUBLICATIONS } from "@/lib/aapex/content";

export const metadata: Metadata = {
  title: "Publications",
};

const FILTERS = ["All", "Working Paper", "Policy Brief", "Data Note", "Testimony"] as const;

export default function PublicationsPage() {
  return (
    <>
      <section className="aapex-hero-glow border-b border-[var(--aapex-border)]">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
            Publications
          </p>
          <h1 className="aapex-display mt-4 max-w-3xl text-4xl text-[var(--aapex-ink)] sm:text-5xl">
            Working papers, briefs, and data notes
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--aapex-muted)]">
            Peer-reviewed internally, released with methods appendices. Full PDFs available
            on request until our open repository launches.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <div className="flex flex-wrap gap-2" role="list" aria-label="Filter by type">
          {FILTERS.map((filter, i) => (
            <span
              key={filter}
              className={`rounded-full px-4 py-1.5 text-xs font-medium ${
                i === 0
                  ? "aapex-tag"
                  : "border border-[var(--aapex-border)] text-[var(--aapex-muted)]"
              }`}
            >
              {filter}
            </span>
          ))}
        </div>
        <p className="mt-4 text-xs text-[var(--aapex-muted)]">
          Filter UI is visual-only in this build—wire to CMS or search when ready.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
        <SectionHeading eyebrow="Library" title="Recent releases" />
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {PUBLICATIONS.map((pub) => (
            <PublicationCard key={pub.title} pub={pub} />
          ))}
        </div>
      </section>

      <CTABand
        title="Subscribe to the Atlantic Policy Digest"
        description="Monthly synthesis of expression and innovation policy—no spam, unsubscribe anytime."
        primaryLabel="Subscribe via contact"
        primaryHref="/contact"
      />
      <div className="h-24" />
    </>
  );
}
