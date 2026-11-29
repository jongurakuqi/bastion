import path from "node:path";

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${name} must be a positive number`);
  return n;
}

function str(name: string, fallback: string): string {
  const raw = process.env[name];
  return raw === undefined || raw === "" ? fallback : raw;
}

/** Apple's p8 key is often stored with escaped newlines. */
function pem(name: string): string {
  const raw = process.env[name];
  if (!raw) return "";
  return raw.trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
}

const origin = str("BX_ORIGIN", "http://localhost:3000").replace(/\/$/, "");

/**
 * Per-environment configuration. Every value has a safe development default;
 * production sets these through the secrets store (ADR-001, ADR-005).
 */
export const config = {
  env: str("NODE_ENV", "development"),
  origin,
  /** WebAuthn relying party. Must equal the registrable domain of `origin`. */
  rpId: str("BX_RP_ID", new URL(origin).hostname),
  rpName: str("BX_RP_NAME", "Bastion"),
  dataDir: path.resolve(process.cwd(), str("BX_DATA_DIR", ".data")),
  /** "file" (PGlite on disk), "memory" (PGlite in memory, tests). Production uses DATABASE_URL (ADR-003). */
  dbMode: str("BX_DB_MODE", "file") as "file" | "memory",

  session: {
    cookie: "__Host-bx_session",
    grantCookie: "__Host-bx_grant",
    idleMs: num("BX_SESSION_IDLE_MIN", 30) * 60_000,
    absoluteMs: num("BX_SESSION_ABSOLUTE_H", 12) * 3_600_000,
    mfaPendingMs: 10 * 60_000,
    stepUpMs: 5 * 60_000,
    restoreWindowMs: 10_000,
  },
  csrfCookie: "__Host-bx_csrf",
  deviceCookie: "__Host-bx_device",
  challengeCookie: "__Host-bx_wa",

  tokens: {
    verifyEmailMs: 24 * 3_600_000,
    resetPasswordMs: 30 * 60_000,
    notMeMs: 7 * 24 * 3_600_000,
    exportDownloadMs: 72 * 3_600_000,
  },
  password: { min: 12, max: 128 },
  breachCheck: {
    enabled: str("BX_BREACH_CHECK", "on") !== "off",
    endpoint: str("BX_BREACH_ENDPOINT", "https://api.pwnedpasswords.com/range/"),
    timeoutMs: num("BX_BREACH_TIMEOUT_MS", 2500),
    /** When the range API cannot be reached: "allow" accepts the password and audits it, "deny" rejects. */
    onUnavailable: str("BX_BREACH_ON_UNAVAILABLE", "allow") as "allow" | "deny",
  },
  export: { cooldownMs: 24 * 3_600_000 },
  deletion: { graceMs: 14 * 24 * 3_600_000 },
  audit: { retentionMs: 365 * 24 * 3_600_000 },
  mfaLockout: { attempts: 5, windowMs: 15 * 60_000 },
  geoipDb: process.env.BX_GEOIP_DB || null,
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  },
  apple: {
    clientId: process.env.APPLE_CLIENT_ID ?? "",
    teamId: process.env.APPLE_TEAM_ID ?? "",
    keyId: process.env.APPLE_KEY_ID ?? "",
    privateKey: pem("APPLE_PRIVATE_KEY"),
  },
  mail: {
    from: str("BX_MAIL_FROM", "Bastion <security@bastionsimulation.com>"),
    resendKey: process.env.RESEND_API_KEY || process.env.BX_RESEND_API_KEY || "",
    smtpHost: process.env.BX_SMTP_HOST || "",
    smtpPort: (() => {
      const n = Number(process.env.BX_SMTP_PORT || "587");
      return Number.isFinite(n) && n > 0 && n < 65536 ? n : 587;
    })(),
    smtpUser: process.env.BX_SMTP_USER || "",
    smtpPass: process.env.BX_SMTP_PASS || "",
  },
} as const;

export type Config = typeof config;

export const isSecureOrigin = config.origin.startsWith("https://") || new URL(config.origin).hostname === "localhost";
