type WordmarkProps = {
  /** Rendered width in CSS pixels. Height follows the 120:13 ratio. */
  width?: number;
  className?: string;
  /** Accessible name. Pass null when a parent already names the link. */
  title?: string | null;
};

const VIEW_W = 120;
const VIEW_H = 13;

/**
 * BASTION wordmark: wide-tracked capitals, 120 x 13 at 1x, drawn in currentColor.
 * textLength pins the advance to the full 120 units so the mark keeps its width
 * regardless of which fallback face renders it.
 */
export function Wordmark({ width = VIEW_W, className, title = "Bastion" }: WordmarkProps) {
  const height = Math.round((width * VIEW_H) / VIEW_W * 100) / 100;
  const labelled = title !== null;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={className}
      role={labelled ? "img" : undefined}
      aria-label={labelled ? title : undefined}
      aria-hidden={labelled ? undefined : true}
      focusable="false"
      style={{ display: "block", flexShrink: 0, overflow: "visible" }}
    >
      <text
        x="0"
        y="11.2"
        fill="currentColor"
        fontFamily="var(--bx-font-sans)"
        fontSize="12.6"
        fontWeight="600"
        textLength={VIEW_W - 2}
        lengthAdjust="spacing"
      >
        BASTION
      </text>
    </svg>
  );
}

export default Wordmark;
