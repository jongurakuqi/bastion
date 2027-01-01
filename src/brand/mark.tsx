/** Planned Seldon mark. The live screens still use the battlement until Phase C. */

export const MARK_DOTS = [
  { cx: 8, cy: 4, r: 1.6 },
  { cx: 12, cy: 4, r: 1.6 },
  { cx: 16, cy: 4, r: 1.6 },
  { cx: 4, cy: 8, r: 1.6 },
  { cx: 8, cy: 12, r: 1.6 },
  { cx: 12, cy: 12, r: 2.2 },
  { cx: 16, cy: 12, r: 1.6 },
  { cx: 20, cy: 16, r: 1.6 },
  { cx: 8, cy: 20, r: 1.6 },
  { cx: 12, cy: 20, r: 1.6 },
  { cx: 16, cy: 20, r: 1.6 },
] as const;

export const MARK_SVG =
  '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="4" r="1.6"/><circle cx="12" cy="4" r="1.6"/><circle cx="16" cy="4" r="1.6"/><circle cx="4" cy="8" r="1.6"/><circle cx="8" cy="12" r="1.6"/><circle cx="12" cy="12" r="2.2"/><circle cx="16" cy="12" r="1.6"/><circle cx="20" cy="16" r="1.6"/><circle cx="8" cy="20" r="1.6"/><circle cx="12" cy="20" r="1.6"/><circle cx="16" cy="20" r="1.6"/></svg>';

export function BrandMark({
  size = 24,
  variant = "dark",
}: {
  size?: number;
  variant?: "dark" | "light";
}) {
  const fill = variant === "light" ? "#0F9F74" : "#7FF0C8";
  const small = size <= 16;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} aria-hidden="true">
      {MARK_DOTS.map((dot) => (
        <circle key={`${dot.cx}-${dot.cy}`} cx={dot.cx} cy={dot.cy} r={small ? 2.2 : dot.r} />
      ))}
    </svg>
  );
}

export default BrandMark;
