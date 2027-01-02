/** Restyle a real radar tile. The clean look suppresses speckle; it does not detect ships. */

export type RadarLook = "clean" | "raw";

const WATER_CUT = 56;

function luminanceAt(pixels: Uint8ClampedArray | Uint8Array, index: number): number {
  return 0.2126 * (pixels[index] ?? 0) + 0.7152 * (pixels[index + 1] ?? 0) + 0.0722 * (pixels[index + 2] ?? 0);
}

function cleanTone(luminance: number): [number, number, number] {
  if (luminance < WATER_CUT) return [6, 8, 10];
  const t = (luminance - WATER_CUT) / (255 - WATER_CUT);
  const tone = Math.round(40 + Math.max(0, Math.min(1, t)) * 118);
  return [tone, tone, Math.min(255, tone + 2)];
}

function median3(source: Float32Array, width: number, height: number): Float32Array {
  const out = new Float32Array(source.length);
  const window = new Float32Array(9);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let count = 0;
      for (let dy = -1; dy <= 1; dy += 1) {
        const yy = Math.max(0, Math.min(height - 1, y + dy));
        for (let dx = -1; dx <= 1; dx += 1) {
          const xx = Math.max(0, Math.min(width - 1, x + dx));
          window[count] = source[yy * width + xx] ?? 0;
          count += 1;
        }
      }
      for (let i = 1; i < 9; i += 1) {
        const value = window[i] ?? 0;
        let j = i;
        while (j > 0 && (window[j - 1] ?? 0) > value) {
          window[j] = window[j - 1] ?? 0;
          j -= 1;
        }
        window[j] = value;
      }
      out[y * width + x] = window[4] ?? 0;
    }
  }
  return out;
}

/** Operator picture: median filter, dark water, quieter land. Raw pixels stay available for the developer view. */
export function restyleRadarPixels(
  pixels: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  look: RadarLook,
): void {
  if (look === "raw") {
    // Leave the source pixels untouched. Speckle and interference stay visible.
    return;
  }
  if (look !== "clean") {
    const exhaustive: never = look;
    return exhaustive;
  }

  const lum = new Float32Array(width * height);
  for (let p = 0, i = 0; p < lum.length; p += 1, i += 4) {
    lum[p] = (pixels[i + 3] ?? 0) < 16 ? 0 : luminanceAt(pixels, i);
  }
  const quiet = median3(lum, width, height);
  for (let p = 0, i = 0; p < quiet.length; p += 1, i += 4) {
    if ((pixels[i + 3] ?? 0) < 16) {
      pixels[i] = 0;
      pixels[i + 1] = 0;
      pixels[i + 2] = 0;
      pixels[i + 3] = 0;
      continue;
    }
    const [r, g, b] = cleanTone(quiet[p] ?? 0);
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
  }
}

export function radarLookFromMap(look: string | undefined): RadarLook {
  return look === "radar-raw" ? "raw" : "clean";
}
