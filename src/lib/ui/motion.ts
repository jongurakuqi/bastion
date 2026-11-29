/** One rhythm for every control. Components read these numbers. They do not invent their own. */

export const MOTION = {
  instant: 80,
  quick: 160,
  standard: 240,
  slow: 360,
  pressScale: 0.96,
  easeOut: "cubic-bezier(0.2, 0, 0, 1)",
  spring: "cubic-bezier(0.2, 0.8, 0.2, 1)",
} as const;

export type MotionName = "instant" | "quick" | "standard" | "slow";

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Movement becomes a cut when the user asks for less motion. Fades stay in CSS. */
export function durationMs(name: MotionName, reduced: boolean): number {
  return reduced ? 0 : MOTION[name];
}

export function motionMs(name: MotionName): number {
  return durationMs(name, prefersReducedMotion());
}
