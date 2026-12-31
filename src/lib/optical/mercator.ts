/** Web Mercator tile bounds in longitude and latitude. */

export function tileBounds(z: number, x: number, y: number): { west: number; south: number; east: number; north: number } {
  const n = 2 ** z;
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const north = mercatorLat(y / n);
  const south = mercatorLat((y + 1) / n);
  return { west, south, east, north };
}

function mercatorLat(fraction: number): number {
  const merc = Math.PI * (1 - 2 * fraction);
  return (Math.atan(Math.sinh(merc)) * 180) / Math.PI;
}

export function lonLatToTile(lon: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return { x, y };
}
