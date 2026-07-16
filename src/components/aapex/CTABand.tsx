import Link from "next/link";

type Props = {
  title: string;
  description: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
};

export default function CTABand({
  title,
  description,
  primaryLabel = "Contact us",
  primaryHref = "/contact",
  secondaryLabel,
  secondaryHref,
}: Props) {
  return (
    <section className="mx-auto max-w-6xl px-5 sm:px-8">
      <div className="aapex-card relative overflow-hidden rounded-3xl px-8 py-12 sm:px-12">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[var(--aapex-accent-soft)] blur-3xl"
          aria-hidden
        />
        <div className="relative max-w-xl">
          <h2 className="aapex-display text-3xl text-[var(--aapex-ink)] sm:text-4xl">
            {title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-[var(--aapex-muted)]">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href={primaryHref}
              className="aapex-btn-primary rounded-lg px-5 py-2.5 text-sm"
            >
              {primaryLabel}
            </Link>
            {secondaryLabel && secondaryHref ? (
              <Link
                href={secondaryHref}
                className="aapex-btn-ghost rounded-lg px-5 py-2.5 text-sm"
              >
                {secondaryLabel}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
