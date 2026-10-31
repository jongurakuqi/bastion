/** Bastion mark — fortress pentagon with a globe cut out. Same geometry as /bastion-mark.svg. */
export default function BastionMark({
  size = 28,
  cutout = "#05070b",
  className,
}: {
  size?: number;
  cutout?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M256 44 L456 192 L382 468 L130 468 L56 192 Z"
        fill="#5eead4"
        stroke="#5eead4"
        strokeWidth="24"
        strokeLinejoin="round"
      />
      <g fill="none" stroke={cutout}>
        <circle cx="256" cy="294" r="92" strokeWidth="26" />
        <ellipse cx="256" cy="294" rx="36" ry="92" strokeWidth="18" />
        <line x1="164" y1="294" x2="348" y2="294" strokeWidth="18" />
      </g>
    </svg>
  );
}
