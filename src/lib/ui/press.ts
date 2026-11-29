export type HapticKind = "selection" | "impact" | "success" | "warning";

const PATTERN: Record<HapticKind, number | number[]> = {
  selection: 8,
  impact: 12,
  success: [8, 40, 12],
  warning: [16, 40, 16],
};

/**
 * Light tick on a phone that exposes the vibration API.
 * iOS Safari does not. Scroll and hover never call this.
 */
export function haptic(kind: HapticKind): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate(PATTERN[kind]);
}

export function pressProps(kind: HapticKind = "impact"): { onPointerDown: () => void } {
  return {
    onPointerDown: () => haptic(kind),
  };
}
