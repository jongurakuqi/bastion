type Pillar = {
  id: string;
  title: string;
  description: string;
  topics: readonly string[];
};

export default function PillarCard({ pillar }: { pillar: Pillar }) {
  return (
    <article className="aapex-card group rounded-2xl p-6 transition-transform duration-300 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-4">
        <h3 className="aapex-display text-xl text-[var(--aapex-ink)]">
          {pillar.title}
        </h3>
        <span className="text-xs text-[var(--aapex-muted)]">{pillar.id}</span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-[var(--aapex-muted)]">
        {pillar.description}
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {pillar.topics.map((topic) => (
          <li
            key={topic}
            className="rounded-full border border-[var(--aapex-border)] px-3 py-1 text-xs text-[var(--aapex-ice)]"
          >
            {topic}
          </li>
        ))}
      </ul>
    </article>
  );
}
