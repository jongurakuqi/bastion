import zlib from "node:zlib";

const W = 280;
const H = 280;

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c ^= data[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const name = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0);
  return Buffer.concat([len, name, data, crc]);
}

function plot(px: Buffer, x: number, y: number, radius: number, alpha: number): void {
  const x0 = Math.max(0, Math.floor(x - radius - 1));
  const y0 = Math.max(0, Math.floor(y - radius - 1));
  const x1 = Math.min(W - 1, Math.ceil(x + radius + 1));
  const y1 = Math.min(H - 1, Math.ceil(y + radius + 1));
  for (let py = y0; py <= y1; py++) {
    for (let px0 = x0; px0 <= x1; px0++) {
      const cover = Math.max(0, Math.min(1, radius + 0.55 - Math.hypot(px0 + 0.5 - x, py + 0.5 - y)));
      const src = cover * alpha;
      if (src <= 0) continue;
      const i = (py * W + px0) * 4;
      const next = Math.round(px[i] * (1 - src) + 255 * src);
      px[i] = next;
      px[i + 1] = next;
      px[i + 2] = next;
      px[i + 3] = 255;
    }
  }
}

let cached: Buffer | null = null;

/** A fragment of the dotted globe. Black field, no text, so the type below stays sharp. */
export function activationMarkPng(): Buffer {
  if (cached) return cached;
  const px = Buffer.alloc(W * H * 4);
  for (let i = 3; i < px.length; i += 4) px[i] = 255;

  const cx = 140;
  const cy = 140;
  const radius = 112;
  const ring = (rx: number, ry: number, count: number, dot: number, alpha: number) => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      plot(px, cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry, dot, alpha);
    }
  };
  ring(radius, radius, 46, 3.1, 0.95);
  ring(radius * 0.66, radius * 0.2, 20, 2.3, 0.62);
  ring(radius * 0.2, radius * 0.66, 16, 2.3, 0.5);
  for (let lat = -36; lat <= 36; lat += 18) {
    for (let lon = -54; lon <= 54; lon += 18) {
      const latR = (lat * Math.PI) / 180;
      const lonR = (lon * Math.PI) / 180;
      plot(px, cx + Math.cos(latR) * Math.sin(lonR) * radius * 0.78, cy - Math.sin(latR) * radius * 0.78, 2, 0.38);
    }
  }

  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    const start = y * (1 + W * 4);
    raw[start] = 0;
    px.copy(raw, start + 1, y * W * 4, (y + 1) * W * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  cached = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return cached;
}
