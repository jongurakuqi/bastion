import fs from "node:fs";
import { isIP } from "node:net";
import UAParser from "ua-parser-js";
import { config } from "../config";

export type DeviceInfo = { browser: string | null; os: string | null; kind: "desktop" | "mobile" | "tablet" };

export function parseUserAgent(ua: string | null): DeviceInfo {
  if (!ua) return { browser: null, os: null, kind: "desktop" };
  const r = new UAParser(ua.slice(0, 512)).getResult();
  const os = r.os.name ? `${r.os.name}${r.os.version ? " " + r.os.version : ""}` : null;
  const type = r.device.type;
  return { browser: r.browser.name ?? null, os, kind: type === "mobile" ? "mobile" : type === "tablet" ? "tablet" : "desktop" };
}

export type GeoInfo = { city: string | null; country: string | null };

type Reader = { get(ip: string): { city?: { names?: Record<string, string> }; country?: { names?: Record<string, string> } } | null };

const g = globalThis as typeof globalThis & { __bxGeo?: Promise<Reader | null> };

/**
 * City and country from a local MaxMind-format database (ADR-007). No third-party lookup.
 * Without BX_GEOIP_DB the lookup returns nulls and the interface shows "Location unavailable".
 */
async function reader(): Promise<Reader | null> {
  if (!g.__bxGeo) {
    g.__bxGeo = (async () => {
      if (!config.geoipDb || !fs.existsSync(config.geoipDb)) return null;
      const maxmind = await import("maxmind");
      return (await maxmind.open(config.geoipDb)) as unknown as Reader;
    })().catch(() => null);
  }
  return g.__bxGeo;
}

function isPrivate(ip: string): boolean {
  return /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80:)/i.test(ip) || ip === "::ffff:127.0.0.1";
}

export async function lookupGeo(ip: string | null): Promise<GeoInfo> {
  if (!ip || !isIP(ip) || isPrivate(ip)) return { city: null, country: null };
  const r = await reader();
  if (!r) return { city: null, country: null };
  try {
    const hit = r.get(ip);
    return { city: hit?.city?.names?.en ?? null, country: hit?.country?.names?.en ?? null };
  } catch {
    return { city: null, country: null };
  }
}
