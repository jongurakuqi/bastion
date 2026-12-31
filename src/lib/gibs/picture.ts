/** Decide whether a JPEG tile contains a picture, rather than an empty composite. */

import jpeg from "jpeg-js";

export function jpegHasPicture(bytes: Uint8Array): boolean {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  try {
    const decoded = jpeg.decode(bytes, { useTArray: true, maxMemoryUsageInMB: 32 });
    const data = decoded.data;
    const pixels = decoded.width * decoded.height;
    if (pixels <= 0) return false;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i]! < 12 && data[i + 1]! < 12 && data[i + 2]! < 12) dark++;
    }
    return dark / pixels < 0.85;
  } catch {
    return false;
  }
}
