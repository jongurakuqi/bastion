import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb } from "../dal/db";
import { clock } from "../clock";
import { config } from "../config";
import { EXERCISES } from "@/lib/preparedness/catalog";
import { MAJOR_CITIES } from "@/lib/preparedness/major-cities";
import { PATHOGENS } from "@/lib/preparedness/pathogens";
import { HOSPITALS, REGIONS, SUPPLIES } from "@/lib/preparedness/scenarios";
import { buildXlsx } from "./xlsx";
import type { Cell, Sheet } from "./xlsx";

const CAP = 5000;

function cell(value: unknown): Cell {
  if (value == null) return "";
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => (item == null ? "" : String(item))).join(", ");
  if (typeof value === "object") return JSON.stringify(value).slice(0, 500);
  return String(value).slice(0, 500);
}

function sheet(name: string, header: string[], records: Record<string, unknown>[]): Sheet {
  return {
    name,
    rows: [header, ...records.map((row) => header.map((key) => cell(row[key])))],
  };
}

async function read(sql: string): Promise<Record<string, unknown>[]> {
  const db = await getDb();
  return db.query<Record<string, unknown>>(sql);
}

async function accountSheets(): Promise<Sheet[]> {
  const [users, emails, providers, sessions, signins, mail, exports, deletions, erasures] = await Promise.all([
    read("SELECT id, display_name, region, language, status, created_at, updated_at FROM users ORDER BY created_at"),
    read("SELECT id, user_id, kind, address, verified_at, created_at FROM emails ORDER BY created_at"),
    read("SELECT id, user_id, provider, subject, email, created_at, last_used_at FROM federated_identities ORDER BY created_at"),
    read(
      `SELECT id, user_id, state, created_at, last_activity_at, auth_at, factors, ip, browser, os, device_kind, city, country, revoked_at, revoked_reason
       FROM sessions ORDER BY created_at DESC LIMIT ${CAP}`,
    ),
    read(
      `SELECT id, occurred_at, actor_id, subject_user_id, action, outcome, ip, session_id, detail
       FROM audit_events ORDER BY occurred_at DESC LIMIT ${CAP}`,
    ),
    read(
      `SELECT id, template, recipient, subject, state, attempts, created_at, sent_at
       FROM mail_outbox ORDER BY created_at DESC LIMIT ${CAP}`,
    ),
    read("SELECT id, user_id, state, requested_at, ready_at, expires_at, downloaded_at FROM export_jobs ORDER BY requested_at DESC"),
    read("SELECT id, user_id, requested_at, executes_at, cancelled_at, completed_at FROM deletion_requests ORDER BY requested_at DESC"),
    read("SELECT id, subject_pseudonym, requested_at, completed_at FROM erasure_records ORDER BY completed_at DESC"),
  ]);
  return [
    sheet("Accounts", ["id", "display_name", "region", "language", "status", "created_at", "updated_at"], users),
    sheet("Emails", ["id", "user_id", "kind", "address", "verified_at", "created_at"], emails),
    sheet("Providers", ["id", "user_id", "provider", "subject", "email", "created_at", "last_used_at"], providers),
    sheet(
      "Sessions",
      ["id", "user_id", "state", "created_at", "last_activity_at", "auth_at", "factors", "ip", "browser", "os", "device_kind", "city", "country", "revoked_at", "revoked_reason"],
      sessions,
    ),
    sheet("Sign-ins", ["id", "occurred_at", "actor_id", "subject_user_id", "action", "outcome", "ip", "session_id", "detail"], signins),
    sheet("Mail", ["id", "template", "recipient", "subject", "state", "attempts", "created_at", "sent_at"], mail),
    sheet("Exports", ["id", "user_id", "state", "requested_at", "ready_at", "expires_at", "downloaded_at"], exports),
    sheet("Deletions", ["id", "user_id", "requested_at", "executes_at", "cancelled_at", "completed_at"], deletions),
    sheet("Erasures", ["id", "subject_pseudonym", "requested_at", "completed_at"], erasures),
  ];
}

function catalogSheets(): Sheet[] {
  return [
    sheet(
      "Exercises",
      ["id", "name", "days", "regions", "description"],
      EXERCISES.map((item) => ({
        id: item.id,
        name: item.name,
        days: item.briefing?.durationDays ?? "",
        regions: item.regions.map((region) => region.name).join(", "),
        description: item.description,
      })),
    ),
    sheet(
      "Regions",
      ["id", "name", "country", "lat", "lng", "population", "connectivity"],
      REGIONS.map((region) => ({
        id: region.id,
        name: region.name,
        country: region.country,
        lat: region.position.lat,
        lng: region.position.lng,
        population: region.population,
        connectivity: region.connectivity,
      })),
    ),
    sheet(
      "Hospitals",
      ["id", "region", "name", "lat", "lng", "beds", "icu_beds"],
      HOSPITALS.map((hospital) => ({
        id: hospital.id,
        region: hospital.regionId,
        name: hospital.name,
        lat: hospital.position.lat,
        lng: hospital.position.lng,
        beds: hospital.beds,
        icu_beds: hospital.icuBeds,
      })),
    ),
    sheet(
      "Supplies",
      ["id", "name", "kind", "lat", "lng", "stock"],
      SUPPLIES.map((node) => ({
        id: node.id,
        name: node.name,
        kind: node.kind,
        lat: node.position.lat,
        lng: node.position.lng,
        stock: node.stock,
      })),
    ),
    sheet(
      "Cities",
      ["id", "name", "country", "country_code", "lat", "lng", "population", "radius_km"],
      MAJOR_CITIES.map((city) => ({
        id: city.id,
        name: city.name,
        country: city.country,
        country_code: city.countryCode,
        lat: city.position.lat,
        lng: city.position.lng,
        population: city.population,
        radius_km: city.radiusKm,
      })),
    ),
    sheet(
      "Pathogens",
      ["id", "name", "category", "description", "era_note"],
      PATHOGENS.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        description: item.description,
        era_note: item.eraNote,
      })),
    ),
  ];
}

/** Writes bastion.xlsx under the server data directory and returns the bytes. */
export async function writeAccountWorkbook(): Promise<Uint8Array> {
  const notes: Sheet = {
    name: "Notes",
    rows: [
      ["What", "Detail"],
      ["Written at", clock.now().toISOString()],
      ["Accounts", "Users, emails, and the Google or Apple subject linked to each account."],
      ["Left out", "Password hashes, session tokens, authenticator secrets, recovery-code hashes, and mail bodies."],
      ["File", "Rewritten after a sign-in, a registration, or an email verification. On this computer a copy is also placed on the Desktop."],
    ],
  };
  const bytes = buildXlsx([notes, ...(await accountSheets()), ...catalogSheets()]);
  if (config.dbMode !== "memory") {
    writeAtomic(path.join(config.dataDir, "bastion.xlsx"), bytes);
    const desktop = path.join(os.homedir(), "Desktop");
    if (fs.existsSync(desktop)) writeAtomic(path.join(desktop, "Bastion.xlsx"), bytes);
  }
  return bytes;
}

function writeAtomic(dest: string, bytes: Uint8Array): void {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = `${dest}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, dest);
}

/** Refreshes the workbook. A write failure must not fail the sign-in that triggered it. */
export async function persistLedger(): Promise<void> {
  if (config.dbMode === "memory") return;
  try {
    await writeAccountWorkbook();
  } catch (err) {
    console.error("account workbook", err instanceof Error ? err.message : "write failed");
  }
}
