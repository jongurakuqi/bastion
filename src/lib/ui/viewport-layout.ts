/** Phone layout is only a narrow portrait screen. A phone turned sideways uses the tablet layout. */

export const PHONE_LAYOUT_QUERY = "(max-width: 760px) and (orientation: portrait)";
export const TABLET_LAYOUT_QUERY =
  "(orientation: landscape) and (max-height: 540px), (min-width: 761px) and (max-width: 1100px)";

export type ViewportLayout = "phone" | "tablet" | "desktop";

export function viewportLayout(phone: boolean, tablet: boolean): ViewportLayout {
  if (phone) return "phone";
  if (tablet) return "tablet";
  return "desktop";
}
