import type { ClimateAreaPolygon, ClimatePack, CycloneSystem, TempAnomalyPoint } from "@/lib/climate/types";

/** Mock land temperature anomaly grid — swap for NOAA / Copernicus later. */
export function mockTempAnomalyGrid(): TempAnomalyPoint[] {
  const out: TempAnomalyPoint[] = [];
  for (let lat = -56; lat <= 72; lat += 8) {
    for (let lng = -180; lng < 180; lng += 10) {
      if (Math.abs(lat) > 58) continue;
      const anomaly =
        Math.sin((lat * Math.PI) / 32) * 1.2 +
        Math.cos((lng * Math.PI) / 45) * 0.9 +
        (lat > 25 && lng > 20 && lng < 140 ? 1.4 : 0) +
        (lat > 35 && lng > -15 && lng < 40 ? -1.1 : 0);
      out.push({
        lat,
        lng,
        tempAnomaly: Math.round(anomaly * 10) / 10,
      });
    }
  }
  return out;
}

export function mockIceFogPolygons(): ClimateAreaPolygon[] {
  return [
    {
      id: "ice-arctic",
      kind: "ice",
      ring: arcticIceRing(),
    },
    {
      id: "ice-barents",
      kind: "ice",
      ring: boxRing(72, 5, 82, 55),
    },
    {
      id: "fog-malacca",
      kind: "fog",
      ring: boxRing(0.5, 98.5, 5.5, 104.5),
    },
    {
      id: "fog-english-channel",
      kind: "fog",
      ring: boxRing(48.5, -6, 52, 4),
    },
    {
      id: "fog-suez-approach",
      kind: "fog",
      ring: boxRing(29.5, 31.5, 32, 34.5),
    },
    {
      id: "fog-panama-approach",
      kind: "fog",
      ring: boxRing(7.5, -81.5, 10.5, -78),
    },
  ];
}

/** Fallback cyclone when EONET has no active severe storm tracks. */
export function mockCycloneAtlantic(): CycloneSystem {
  const track: CycloneSystem["track"] = [];
  const pts: [number, number][] = [
    [22, -82],
    [25, -88],
    [27.5, -92],
    [29.2, -94.5],
    [29.8, -95.4],
  ];
  for (let i = 0; i < pts.length; i++) {
    track.push({ lat: pts[i][0], lng: pts[i][1], t: i / (pts.length - 1) });
  }
  return {
    id: "mock-cyclone-atlantic",
    name: "Gulf demo storm (mock track → Houston)",
    source: "mock",
    track,
    coneRing: buildConeRing(track, 6, 4),
  };
}

export function buildClimatePackMock(): ClimatePack {
  return {
    tempAnomalies: mockTempAnomalyGrid(),
    areaPolygons: mockIceFogPolygons(),
    cyclones: [mockCycloneAtlantic()],
    generatedAt: new Date().toISOString(),
  };
}

function boxRing(
  latMin: number,
  lngMin: number,
  latMax: number,
  lngMax: number
): [number, number][] {
  return [
    [lngMin, latMin],
    [lngMax, latMin],
    [lngMax, latMax],
    [lngMin, latMax],
    [lngMin, latMin],
  ];
}

function arcticIceRing(): [number, number][] {
  const ring: [number, number][] = [];
  for (let lng = -180; lng <= 180; lng += 12) {
    ring.push([lng, 72]);
  }
  for (let lng = 180; lng >= -180; lng -= 12) {
    ring.push([lng, 82]);
  }
  ring.push([ring[0][0], ring[0][1]]);
  return ring;
}

export function buildConeRing(
  track: CycloneSystem["track"],
  spreadDeg: number,
  aheadIdx: number
): [number, number][] {
  const end = track[Math.min(track.length - 1, aheadIdx)] ?? track[track.length - 1];
  const prev = track[Math.max(0, aheadIdx - 1)] ?? end;
  const dLat = end.lat - prev.lat;
  const dLng = end.lng - prev.lng;
  const len = Math.hypot(dLat, dLng) || 1;
  const nLat = dLat / len;
  const nLng = dLng / len;
  const pLat = -nLng;
  const pLng = nLat;
  const apex = track[0];
  const left: [number, number] = [
    end.lng + pLng * spreadDeg,
    end.lat + pLat * spreadDeg,
  ];
  const right: [number, number] = [
    end.lng - pLng * spreadDeg,
    end.lat - pLat * spreadDeg,
  ];
  return [
    [apex.lng, apex.lat],
    [left[0], left[1]],
    [right[0], right[1]],
    [apex.lng, apex.lat],
  ];
}
