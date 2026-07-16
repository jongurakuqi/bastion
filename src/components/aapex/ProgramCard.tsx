import Link from "next/link";

type Program = {
  slug: string;
  title: string;
  status: string;
  summary: string;
  outcomes: readonly string[];
};

export default function ProgramCard({ program }: { program: Program }) {
  return (
    <article className="aapex-card flex h-full flex-col rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="aapex-tag rounded-full px-3 py-1 text-xs font-medium">
          {program.status}
        </span>
        <span className="font-mono text-xs text-[var(--aapex-muted)]">
          {program.slug}
        </span>
      </div>
      <h3 className="aapex-display mt-4 text-2xl text-[var(--aapex-ink)]">
        {program.title}
      </h3>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-[var(--aapex-muted)]">
        {program.summary}
      </p>
      <ul className="mt-5 space-y-2 border-t border-[var(--aapex-border)] pt-5">
        {program.outcomes.map((item) => (
          <li
            key={item}
            className="flex items-center gap-2 text-sm text-[var(--aapex-ink)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--aapex-accent)]" />
            {item}
          </li>
        ))}
      </ul>
      <Link
        href="/contact"
        className="mt-6 inline-flex text-sm font-medium text-[var(--aapex-ice)] hover:text-[var(--aapex-accent)]"
      >
        Inquire about this program →
      </Link>
    </article>
  );
}
