"use client";

import { PRODUCT_WORDMARK } from "@/copy/brand";

/** Console wordmark: the product name only, with no mark beside it. */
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
      aria-label={PRODUCT_WORDMARK}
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
        {PRODUCT_WORDMARK}
      </text>
    </svg>
  );
}
