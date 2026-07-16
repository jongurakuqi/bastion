// AISStream.io — free global AIS WebSocket (sign in with GitHub, no payment).
// Docs: https://aisstream.io/documentation

import {
  bboxForRadiusKm,
  distanceKm,
  summarizeVessels,
  type VesselFleetSnapshot,
  type VesselKind,
  type VesselPosition,
  type ZoneVesselSnapshot,
} from "@/lib/marinetraffic";
import {
  aisTypeLabel,
  inferShipCategory,
  type ShipCategory,
} from "@/lib/ship-categories";
import { cleanAisText, flagFromCallSign, flagFromMmsi } from "@/lib/ship-flag";

const WS_URL = "wss://stream.aisstream.io/v0/stream";
/** How long to listen per snapshot (serverless-friendly). */
const COLLECT_MS = 12_000;
const COLLECT_MS_SINGLE_ZONE = 22_000;
const COLLECT_MS_WORLD_FLEET = 22_000;
const COLLECT_MS_VIEWPORT = 16_000;
const OPEN_TIMEOUT_MS = 12_000;
/** AISStream may limit boxes per subscription — batch if needed. */
const MAX_BOXES_PER_SESSION = 12;

type RawFix = {
  mmsi: number;
  lat: number;
  lng: number;
  sog: number | null;
  cog: number | null;
  heading: number | null;
};

type VesselMeta = {
  mmsi: number;
  name: string;
  kind: VesselKind;
  category: ShipCategory;
  typeName: string;
  aisTypeCode: number | null;
  destination: string | null;
  callSign: string | null;
  flag: string | null;
};

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function aisStreamKey(): string | null {
  return (
    process.env.AISSTREAM_API_KEY?.trim() ??
    process.env.AIS_API_KEY?.trim() ??
    null
  );
}

export function aisstreamConfigured(): boolean {
  return Boolean(aisStreamKey());
}

function bboxForAisStream(lat: number, lng: number, radiusKm: number): [[number, number], [number, number]] {
  const box = bboxForRadiusKm(lat, lng, radiusKm);
  // AISStream: [[minLat, minLon], [maxLat, maxLon]]
  return [
    [box.minLat, box.minLng],
    [box.maxLat, box.maxLng],
  ];
}

function kindFromShipType(type: unknown): VesselKind {
  const n = num(type);
  if (n === null) return "other";
  if (n >= 80 && n <= 89) return "tanker";
  if (n >= 70 && n <= 79) return "cargo";
  if (n === 71 || n === 72 || n === 73 || n === 74) return "container";
  return "other";
}

function parsePositionReport(msg: Record<string, unknown>): RawFix | null {
  const message = msg.Message as Record<string, unknown> | undefined;
  if (!message) return null;

  const type = String(msg.MessageType ?? "");
  const pr =
    (message.PositionReport as Record<string, unknown> | undefined) ??
    (message.StandardClassBPositionReport as Record<string, unknown> | undefined) ??
    (message.ExtendedClassBPositionReport as Record<string, unknown> | undefined);

  if (!pr && !type.includes("Position")) return null;
  const block = pr ?? message;

  const mmsi = num(pr?.UserID ?? block.UserID);
  const lat = num(pr?.Latitude ?? block.Latitude);
  const lng = num(pr?.Longitude ?? block.Longitude);
  if (mmsi === null || lat === null || lng === null) return null;

  const sog = num(pr?.Sog ?? block.Sog);
  const cog = num(pr?.Cog ?? block.Cog);
  const heading = num(pr?.TrueHeading ?? pr?.Heading ?? block.TrueHeading ?? block.Heading);

  return {
    mmsi,
    lat,
    lng,
    sog: sog !== null && sog >= 102.3 ? null : sog,
    cog: cog !== null && cog >= 360 ? null : cog,
    heading: heading !== null && (heading >= 360 || heading === 511) ? null : heading,
  };
}

function parseStaticData(msg: Record<string, unknown>): VesselMeta | null {
  const staticTypes = ["ShipStaticData", "StaticDataReport"];
  if (!staticTypes.includes(String(msg.MessageType))) return null;
  const message = msg.Message as Record<string, unknown> | undefined;
  const block =
    (message?.ShipStaticData as Record<string, unknown> | undefined) ??
    (message?.StaticDataReport as Record<string, unknown> | undefined);
  if (!block) return null;

  const mmsi = num(block.UserID);
  if (mmsi === null) return null;

  const nameRaw = block.Name ?? block.VesselName;
  const name =
    typeof nameRaw === "string" ? cleanAisText(nameRaw.replace(/@+$/, "").trim()) : null;
  const aisTypeCode = num(block.Type ?? block.ShipType);
  const typeName = aisTypeLabel(aisTypeCode);
  const kind = kindFromShipType(aisTypeCode);
  const category = inferShipCategory(typeName, aisTypeCode, kind);
  const destination = cleanAisText(
    typeof block.Destination === "string" ? block.Destination : null
  );
  const callSign = cleanAisText(
    typeof block.CallSign === "string" ? block.CallSign : null
  );

  return {
    mmsi,
    name: name || `MMSI ${mmsi}`,
    kind,
    category,
    typeName,
    aisTypeCode,
    destination,
    callSign,
    flag: flagFromCallSign(callSign) ?? flagFromMmsi(String(mmsi)),
  };
}

async function wsMessageText(event: MessageEvent): Promise<string> {
  const data = event.data;
  if (typeof data === "string") return data;
  if (data instanceof ArrayBuffer) return new TextDecoder().decode(data);
  if (ArrayBuffer.isView(data)) {
    return new TextDecoder().decode(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  }
  if (typeof Blob !== "undefined" && data instanceof Blob) return data.text();
  return String(data);
}

/** Serialize WS sessions — AISStream rate-limits parallel connects on one API key. */
type StreamCollect = {
  fixes: Map<number, RawFix>;
  meta: Map<number, VesselMeta>;
};

type AisCollectGate = { aisCollectChain?: Promise<unknown> };
const collectGate = globalThis as unknown as AisCollectGate;

async function withCollectLock<T>(fn: () => Promise<T>): Promise<T> {
  const prev = collectGate.aisCollectChain ?? Promise.resolve();
  let release!: () => void;
  collectGate.aisCollectChain = new Promise<void>((r) => {
    release = r;
  });
  await prev.catch(() => undefined);
  try {
    return await fn();
  } finally {
    release();
  }
}

function collectFromStreamOnce(
  apiKey: string,
  boundingBoxes: [[number, number], [number, number]][],
  collectMs = COLLECT_MS
): Promise<StreamCollect> {
  const fixes = new Map<number, RawFix>();
  const meta = new Map<number, VesselMeta>();

  return new Promise((resolve, reject) => {
    let settled = false;
    let collectTimer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (collectTimer) clearTimeout(collectTimer);
      try {
        ws.close();
      } catch {
        /* already closed */
      }
      resolve({ fixes, meta });
    };

    const ws = new WebSocket(WS_URL);

    const openTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {
          /* noop */
        }
        reject(new Error("AISStream connection timeout"));
      }
    }, OPEN_TIMEOUT_MS);

    ws.addEventListener("open", () => {
      clearTimeout(openTimer);
      ws.send(
        JSON.stringify({
          APIkey: apiKey,
          BoundingBoxes: boundingBoxes,
          FilterMessageTypes: [
            "PositionReport",
            "ShipStaticData",
            "StandardClassBPositionReport",
            "ExtendedClassBPositionReport",
          ],
        })
      );
      collectTimer = setTimeout(finish, collectMs);
    });

    ws.addEventListener("message", (event) => {
      void (async () => {
        try {
          const raw = await wsMessageText(event);
          const msg = JSON.parse(raw) as Record<string, unknown>;
          const fix = parsePositionReport(msg);
          if (fix) fixes.set(fix.mmsi, fix);
          const stat = parseStaticData(msg);
          if (stat) meta.set(stat.mmsi, stat);
        } catch {
          /* skip malformed */
        }
      })();
    });

    ws.addEventListener("error", () => {
      if (!settled) {
        settled = true;
        clearTimeout(openTimer);
        if (collectTimer) clearTimeout(collectTimer);
        try {
          ws.close();
        } catch {
          /* noop */
        }
        reject(new Error("AISStream WebSocket error"));
      }
    });

    ws.addEventListener("close", () => {
      clearTimeout(openTimer);
      if (!settled) finish();
    });
  });
}

async function collectFromStream(
  apiKey: string,
  boundingBoxes: [[number, number], [number, number]][],
  collectMs = COLLECT_MS
): Promise<StreamCollect> {
  return withCollectLock(async () => {
    // Avoid two sockets on one API key (global warm + zone collect)
    pauseGlobalAisStream();
    try {
      try {
        return await collectFromStreamOnce(apiKey, boundingBoxes, collectMs);
      } catch {
        await new Promise((r) => setTimeout(r, 1200));
        return collectFromStreamOnce(apiKey, boundingBoxes, collectMs);
      }
    } finally {
      resumeGlobalAisStream();
    }
  });
}

function fixToVessel(
  fix: RawFix,
  zoneId: string,
  centerLat: number,
  centerLng: number,
  meta: Map<number, VesselMeta>
): VesselPosition {
  const dist = distanceKm(centerLat, centerLng, fix.lat, fix.lng);
  const m = meta.get(fix.mmsi);
  const speedKn = fix.sog;
  const anchored = speedKn !== null && speedKn < 0.5;
  const kind = m?.kind ?? "other";
  const category = m?.category ?? "other";

  return {
    id: String(fix.mmsi),
    mmsi: String(fix.mmsi),
    name: m?.name ?? `MMSI ${fix.mmsi}`,
    lat: fix.lat,
    lng: fix.lng,
    speedKn,
    heading: fix.heading,
    course: fix.cog,
    typeName: m?.typeName ?? "Vessel",
    kind,
    category,
    flag: m?.flag ?? flagFromMmsi(String(fix.mmsi)),
    destination: m?.destination ?? null,
    callSign: m?.callSign ?? null,
    aisTypeCode: m?.aisTypeCode ?? null,
    zoneId,
    distanceKm: Math.round(dist * 10) / 10,
    anchored,
  };
}

function zoneSnapFromFixes(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm: number,
  fixes: Map<number, RawFix>,
  meta: Map<number, VesselMeta>
): ZoneVesselSnapshot {
  const vessels: VesselPosition[] = [];
  for (const fix of fixes.values()) {
    if (distanceKm(lat, lng, fix.lat, fix.lng) > radiusKm) continue;
    vessels.push(fixToVessel(fix, zoneId, lat, lng, meta));
  }
  return summarizeVessels(zoneId, vessels, undefined, "AISStream");
}

export async function getFleetNearZonesAisStream(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm: number
): Promise<VesselFleetSnapshot> {
  const apiKey = aisStreamKey();
  if (!apiKey) {
    return {
      byZone: {},
      all: [],
      available: false,
      reason: "Free AIS: sign in at aisstream.io → API Keys → paste AISSTREAM_API_KEY in .env.local",
      provider: null,
      generatedAt: new Date().toISOString(),
    };
  }

  if (defs.length === 0) {
    return {
      byZone: {},
      all: [],
      available: false,
      reason: "No zones",
      provider: null,
      generatedAt: new Date().toISOString(),
    };
  }

  ensureGlobalAisStream();
  const fromGlobal = fleetFromGlobalCache(defs, radiusKm);
  if (fromGlobal && fromGlobal.all.length > 0) {
    return fromGlobal;
  }

  try {
    const useWorldwide = defs.length > 1;
    const boundingBoxes = useWorldwide
      ? GLOBAL_AIS_BOXES
      : defs.map((d) => bboxForAisStream(d.lat, d.lng, radiusKm));
    const collectMs = useWorldwide
      ? COLLECT_MS_WORLD_FLEET
      : defs.length === 1
        ? COLLECT_MS_SINGLE_ZONE
        : COLLECT_MS;

    const { fixes, meta } =
      !useWorldwide && boundingBoxes.length <= MAX_BOXES_PER_SESSION
        ? await collectFromStream(apiKey, boundingBoxes, collectMs)
        : await collectBatched(apiKey, boundingBoxes, collectMs);

    const snapshots = defs.map((d) => zoneSnapFromFixes(d.id, d.lat, d.lng, radiusKm, fixes, meta));

    const byZone: Record<string, ZoneVesselSnapshot> = {};
    const seen = new Set<string>();
    const all: VesselPosition[] = [];

    for (const s of snapshots) {
      byZone[s.zoneId] = s;
      for (const v of s.vessels) {
        const key = v.mmsi || v.id;
        if (seen.has(key)) continue;
        seen.add(key);
        all.push(v);
      }
    }

    const hasData = all.length > 0;

    return {
      byZone,
      all,
      available: hasData,
      reason: hasData ? undefined : `No vessels heard within ${radiusKm} km of zone (AIS coverage varies)`,
      provider: "AISStream",
      generatedAt: new Date().toISOString(),
    };
  } catch (e) {
    const cached = fleetFromGlobalCache(defs, radiusKm);
    if (cached && cached.all.length > 0) return cached;

    const msg = e instanceof Error ? e.message : String(e);
    return {
      byZone: {},
      all: [],
      available: false,
      reason: `AISStream: ${msg}`,
      provider: "AISStream",
      generatedAt: new Date().toISOString(),
    };
  }
}

export async function getVesselsNearZoneAisStream(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm: number
): Promise<ZoneVesselSnapshot> {
  const fleet = await getFleetNearZonesAisStream([{ id: zoneId, lat, lng }], radiusKm);
  return fleet.byZone[zoneId] ?? summarizeVessels(zoneId, [], fleet.reason, "AISStream");
}

/** Live AIS for any map viewport bbox (not limited to chokepoint/port zones). */
export async function getVesselsInBboxAisStream(
  minLat: number,
  minLng: number,
  maxLat: number,
  maxLng: number
): Promise<VesselPosition[]> {
  const apiKey = aisStreamKey();
  if (!apiKey) return [];

  ensureGlobalAisStream();
  const cached = getGlobalCachedVessels({ minLat, minLng, maxLat, maxLng }, "viewport");
  if (cached.length > 0) return cached;

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const radiusKm = Math.max(
    distanceKm(centerLat, centerLng, minLat, minLng),
    distanceKm(centerLat, centerLng, maxLat, maxLng)
  );

  try {
    const boundingBoxes: [[number, number], [number, number]][] = [
      [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
    ];
    const { fixes, meta } = await collectFromStream(
      apiKey,
      boundingBoxes,
      COLLECT_MS_VIEWPORT
    );
    return zoneSnapFromFixes("viewport", centerLat, centerLng, radiusKm, fixes, meta).vessels;
  } catch {
    return [];
  }
}

async function collectBatched(
  apiKey: string,
  boundingBoxes: [[number, number], [number, number]][],
  collectMs: number
): Promise<{ fixes: Map<number, RawFix>; meta: Map<number, VesselMeta> }> {
  const fixes = new Map<number, RawFix>();
  const meta = new Map<number, VesselMeta>();

  for (let i = 0; i < boundingBoxes.length; i += MAX_BOXES_PER_SESSION) {
    const batch = boundingBoxes.slice(i, i + MAX_BOXES_PER_SESSION);
    const part = await collectFromStream(apiKey, batch, collectMs);
    for (const [mmsi, fix] of part.fixes) fixes.set(mmsi, fix);
    for (const [mmsi, m] of part.meta) meta.set(mmsi, m);
  }

  return { fixes, meta };
}

// --- Global persistent AIS cache (Osiris-style worldwide stream) ---

const GLOBAL_MAX_SHIPS = 50_000;
const GLOBAL_STALE_MS = 30 * 60 * 1000;

const GLOBAL_AIS_BOXES: [[number, number], [number, number]][] = [
  [[-90, -180], [90, 180]],
];

type GlobalAisState = {
  aisGlobalFixes?: Map<number, RawFix>;
  aisGlobalMeta?: Map<number, VesselMeta>;
  aisGlobalLastSeen?: Map<number, number>;
  aisGlobalConnecting?: boolean;
};

const globalAis = globalThis as unknown as GlobalAisState;

function globalFixes(): Map<number, RawFix> {
  if (!globalAis.aisGlobalFixes) globalAis.aisGlobalFixes = new Map();
  return globalAis.aisGlobalFixes;
}

function globalMeta(): Map<number, VesselMeta> {
  if (!globalAis.aisGlobalMeta) globalAis.aisGlobalMeta = new Map();
  return globalAis.aisGlobalMeta;
}

function globalLastSeen(): Map<number, number> {
  if (!globalAis.aisGlobalLastSeen) globalAis.aisGlobalLastSeen = new Map();
  return globalAis.aisGlobalLastSeen;
}

function touchMmsi(mmsi: number): void {
  globalLastSeen().set(mmsi, Date.now());
}

function ingestGlobalAisMessage(msg: Record<string, unknown>): void {
  const meta = msg.MetaData as Record<string, unknown> | undefined;
  const mmsiFromMeta = num(meta?.MMSI);

  const fix = parsePositionReport(msg);
  const fixes = globalFixes();
  if (fix) {
    fixes.set(fix.mmsi, fix);
    touchMmsi(fix.mmsi);
  } else if (mmsiFromMeta !== null) {
    const message = msg.Message as Record<string, unknown> | undefined;
    const pr = message?.PositionReport as Record<string, unknown> | undefined;
    if (pr) {
      const lat = num(pr.Latitude);
      const lng = num(pr.Longitude);
      if (lat !== null && lng !== null) {
        fixes.set(mmsiFromMeta, {
          mmsi: mmsiFromMeta,
          lat,
          lng,
          sog: num(pr.Sog),
          cog: num(pr.Cog),
          heading: num(pr.TrueHeading ?? pr.Cog),
        });
        touchMmsi(mmsiFromMeta);
      }
    }
  }

  const stat = parseStaticData(msg);
  const metaMap = globalMeta();
  if (stat) {
    metaMap.set(stat.mmsi, stat);
    touchMmsi(stat.mmsi);
  } else if (mmsiFromMeta !== null) {
    const existing = metaMap.get(mmsiFromMeta);
    const shipName = meta?.ShipName;
    if (typeof shipName === "string" && shipName.trim()) {
      metaMap.set(mmsiFromMeta, {
        mmsi: mmsiFromMeta,
        name: cleanAisText(shipName.trim()) ?? `MMSI ${mmsiFromMeta}`,
        kind: existing?.kind ?? "other",
        category: existing?.category ?? "other",
        typeName: existing?.typeName ?? "Vessel",
        aisTypeCode: existing?.aisTypeCode ?? null,
        destination: existing?.destination ?? null,
        callSign: existing?.callSign ?? null,
        flag: existing?.flag ?? flagFromMmsi(String(mmsiFromMeta)),
      });
    }
  }

  if (fixes.size > GLOBAL_MAX_SHIPS) {
    const oldest = fixes.keys().next().value;
    if (oldest != null) fixes.delete(oldest);
  }
}

function pruneGlobalCache(): void {
  const fixes = globalFixes();
  const lastSeen = globalLastSeen();
  const cutoff = Date.now() - GLOBAL_STALE_MS;
  for (const [mmsi] of fixes.entries()) {
    const ts = lastSeen.get(mmsi) ?? 0;
    if (ts < cutoff) {
      fixes.delete(mmsi);
      lastSeen.delete(mmsi);
      globalMeta().delete(mmsi);
    }
  }
}

type GlobalAisWsState = AisCollectGate & {
  aisGlobalWs?: WebSocket | null;
  aisGlobalConnecting?: boolean;
  aisGlobalPaused?: boolean;
};

const globalWsState = globalThis as unknown as GlobalAisWsState;

/** Serverless (Vercel) cannot keep a durable WS — skip persistent global listener there. */
function allowPersistentGlobalStream(): boolean {
  if (process.env.AIS_GLOBAL_STREAM === "0") return false;
  if (process.env.AIS_GLOBAL_STREAM === "1") return true;
  // Durable process: local `next start` / long-lived Node. Vercel isolates kill the socket.
  return !process.env.VERCEL;
}

function pauseGlobalAisStream(): void {
  globalWsState.aisGlobalPaused = true;
  const ws = globalWsState.aisGlobalWs;
  globalWsState.aisGlobalWs = null;
  globalWsState.aisGlobalConnecting = false;
  if (ws) {
    try {
      ws.close();
    } catch {
      /* noop */
    }
  }
}

function resumeGlobalAisStream(): void {
  globalWsState.aisGlobalPaused = false;
  ensureGlobalAisStream();
}

/** Start a background worldwide AISStream listener (long-lived Node only). */
export function ensureGlobalAisStream(): void {
  if (!allowPersistentGlobalStream()) return;
  if (globalWsState.aisGlobalPaused) return;

  const apiKey = aisStreamKey();
  if (!apiKey || globalWsState.aisGlobalConnecting || globalWsState.aisGlobalWs) return;
  globalWsState.aisGlobalConnecting = true;

  let ws: WebSocket;
  try {
    ws = new WebSocket(WS_URL);
  } catch {
    globalWsState.aisGlobalConnecting = false;
    return;
  }

  globalWsState.aisGlobalWs = ws;

  ws.addEventListener("open", () => {
    globalWsState.aisGlobalConnecting = false;
    ws.send(
      JSON.stringify({
        APIkey: apiKey,
        BoundingBoxes: GLOBAL_AIS_BOXES,
        FilterMessageTypes: ["PositionReport", "ShipStaticData", "StandardClassBPositionReport"],
      })
    );
  });

  ws.addEventListener("message", (event) => {
    void (async () => {
      try {
        const raw = await wsMessageText(event);
        const msg = JSON.parse(raw) as Record<string, unknown>;
        ingestGlobalAisMessage(msg);
      } catch {
        /* skip malformed */
      }
    })();
  });

  ws.addEventListener("close", () => {
    globalWsState.aisGlobalConnecting = false;
    if (globalWsState.aisGlobalWs === ws) globalWsState.aisGlobalWs = null;
    if (!globalWsState.aisGlobalPaused && allowPersistentGlobalStream()) {
      setTimeout(ensureGlobalAisStream, 5000);
    }
  });

  ws.addEventListener("error", () => {
    try {
      ws.close();
    } catch {
      /* noop */
    }
  });
}

export function globalAisVesselCount(): number {
  ensureGlobalAisStream();
  pruneGlobalCache();
  return globalFixes().size;
}

export function getGlobalCachedVessels(
  bbox?: { minLat: number; minLng: number; maxLat: number; maxLng: number },
  zoneId = "global"
): VesselPosition[] {
  ensureGlobalAisStream();
  pruneGlobalCache();
  const fixes = globalFixes();
  const meta = globalMeta();
  const vessels: VesselPosition[] = [];

  for (const fix of fixes.values()) {
    if (bbox) {
      if (fix.lat < bbox.minLat || fix.lat > bbox.maxLat) continue;
      if (fix.lng < bbox.minLng || fix.lng > bbox.maxLng) continue;
    }
    vessels.push(fixToVessel(fix, zoneId, fix.lat, fix.lng, meta));
  }

  return vessels;
}

function fleetFromGlobalCache(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm: number
): VesselFleetSnapshot | null {
  const all = getGlobalCachedVessels();
  if (all.length === 0) return null;

  const byZone: Record<string, ZoneVesselSnapshot> = {};
  const seen = new Set<string>();
  const merged: VesselPosition[] = [];

  for (const d of defs) {
    const inZone = all.filter((v) => distanceKm(d.lat, d.lng, v.lat, v.lng) <= radiusKm);
    const vessels = inZone.map((v) => ({ ...v, zoneId: d.id }));
    byZone[d.id] = summarizeVessels(d.id, vessels, undefined, "AISStream");
    for (const v of vessels) {
      const key = v.mmsi || v.id;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(v);
    }
  }

  return {
    byZone,
    all: merged,
    available: merged.length > 0,
    provider: "AISStream",
    generatedAt: new Date().toISOString(),
  };
}
