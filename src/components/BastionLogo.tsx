"use client";

/** Bastion wordmark — text only (no mark). Maritime-chrome parity. */
export default function BastionLogo({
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
      aria-label="Bastion"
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
        BASTION
      </text>
    </svg>
  );
}
