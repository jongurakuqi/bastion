import { THEME_BOOT_SCRIPT } from "./theme";

/**
 * Render once near the top of a layout. Pass the CSP nonce when the route
 * runs under the strict policy (read it from the `x-nonce` request header).
 */
export function ThemeScript({ nonce }: { nonce?: string }) {
  return <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />;
}

export default ThemeScript;
