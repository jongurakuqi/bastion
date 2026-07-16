import { STATS } from "@/lib/aapex/content";

export default function StatStrip() {
  return (
    <section
      className="border-y border-[var(--aapex-border)] bg-[var(--aapex-bg-elevated)]"
      aria-label="Institute metrics"
    >
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-10 sm:grid-cols-4 sm:px-8">
        {STATS.map((stat) => (
          <div key={stat.label} className="text-center sm:text-left">
            <p className="aapex-display text-4xl text-[var(--aapex-accent)]">
              {stat.value}
            </p>
            <p className="mt-1 text-sm text-[var(--aapex-muted)]">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
