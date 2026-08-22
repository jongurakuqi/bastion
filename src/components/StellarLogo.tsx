"use client";

/** Stellar wordmark — text only (no star mark). Same as Maritime. */
export default function StellarLogo({
  size = 22,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  const height = size;
  const width = size * 4.2;

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 168 40"
      className={`block shrink-0 leading-none ${className}`}
      role="img"
      aria-label="Stellar"
    >
      <text
        x={0}
        y={30}
        fill="currentColor"
        fontSize="28"
        fontWeight="700"
        fontFamily='var(--font-geist-sans), system-ui, "Helvetica Neue", Helvetica, Arial, sans-serif'
        letterSpacing="0.14em"
      >
        STELLAR
      </text>
    </svg>
  );
}
