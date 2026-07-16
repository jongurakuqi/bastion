type Props = {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
};

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: Props) {
  const centered = align === "center";

  return (
    <div className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--aapex-ice)]">
          {eyebrow}
        </p>
      ) : null}
      <h2
        className={`aapex-display mt-3 text-3xl text-[var(--aapex-ink)] sm:text-4xl ${centered ? "" : ""}`}
      >
        {title}
      </h2>
      {description ? (
        <p className="mt-4 text-base leading-relaxed text-[var(--aapex-muted)]">
          {description}
        </p>
      ) : null}
    </div>
  );
}
