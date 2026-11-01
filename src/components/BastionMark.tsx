/** Bastion mark — a battlement. Same geometry as /bastion-mark.svg. */
export default function BastionMark({
  size = 28,
  className,
}: {
  size?: number;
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
        fill="#5eead4"
        d="M56 424 V304 H128 V136 H200 V304 H248 V136 H320 V304 H368 V136 H440 V304 H456 V424 Z"
      />
    </svg>
  );
}
