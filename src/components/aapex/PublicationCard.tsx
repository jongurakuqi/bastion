type Publication = {
  type: string;
  date: string;
  title: string;
  authors: string;
  excerpt: string;
  href: string;
};

export default function PublicationCard({ pub }: { pub: Publication }) {
  return (
    <article className="aapex-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-semibold uppercase tracking-wider text-[var(--aapex-gold)]">
          {pub.type}
        </span>
        <span className="text-[var(--aapex-muted)]">{pub.date}</span>
      </div>
      <h3 className="aapex-display mt-4 text-xl leading-snug text-[var(--aapex-ink)]">
        <a href={pub.href} className="hover:text-[var(--aapex-accent)]">
          {pub.title}
        </a>
      </h3>
      <p className="mt-2 text-sm text-[var(--aapex-muted)]">{pub.authors}</p>
      <p className="mt-4 text-sm leading-relaxed text-[var(--aapex-muted)]">
        {pub.excerpt}
      </p>
      <a
        href={pub.href}
        className="mt-5 inline-flex text-sm font-medium text-[var(--aapex-ice)] hover:text-[var(--aapex-accent)]"
      >
        Read summary →
      </a>
    </article>
  );
}
