/** Restyle a real radar tile toward the dark land and near-black water look. */

export function radarPixel(r: number, g: number, b: number, a: number): [number, number, number, number] {
  if (a < 16) return [0, 0, 0, 0];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luminance < 18) return [4, 6, 8, a];
  const grey = Math.round(28 + luminance * 0.55);
  const tone = Math.max(32, Math.min(168, grey));
  return [tone, tone, tone + 2, a];
}

export function radarTileHasPicture(pixels: Uint8ClampedArray): boolean {
  let lit = 0;
  const total = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 0) > 16 && ((pixels[i] ?? 0) > 12 || (pixels[i + 1] ?? 0) > 12 || (pixels[i + 2] ?? 0) > 12)) lit += 1;
  }
  return total > 0 && lit / total > 0.02;
}
