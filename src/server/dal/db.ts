import "server-only";
import fs from "node:fs";
import path from "node:path";
import { config } from "../config";

export type Params = ReadonlyArray<unknown>;

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: Params): Promise<T[]>;
}

export interface Db extends Queryable {
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type PgliteLike = {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
  transaction<T>(fn: (tx: { query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }> }) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

const MIGRATIONS_DIR = path.join(process.cwd(), "src", "server", "dal", "migrations");

async function openPglite(dataDir: string | null): Promise<PgliteLike> {
  // Runtime import so the bundler leaves PGlite's WASM in node_modules.
  // The specifier stays a literal so the server file trace includes the package.
  const mod = (await import("@electric-sql/pglite")) as {
    PGlite: new (dir?: string) => PgliteLike;
  };
  if (dataDir) {
    fs.mkdirSync(dataDir, { recursive: true });
    return new mod.PGlite(dataDir);
  }
  return new mod.PGlite();
}

export async function migrate(db: { exec(sql: string): Promise<unknown>; query<T>(sql: string, p?: unknown[]): Promise<{ rows: T[] }> }): Promise<string[]> {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const applied = new Set((await db.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    await db.exec(`BEGIN; ${sql}; INSERT INTO schema_migrations (name) VALUES ('${file.replace(/'/g, "")}'); COMMIT;`);
    ran.push(file);
  }
  return ran;
}

function wrap(pg: PgliteLike): Db {
  return {
    async query<T>(sql: string, params: Params = []) {
      return (await pg.query<T>(sql, [...params])).rows;
    },
    async tx<T>(fn: (q: Queryable) => Promise<T>) {
      return pg.transaction(async (t) =>
        fn({
          async query<R>(sql: string, params: Params = []) {
            return (await t.query<R>(sql, [...params])).rows;
          },
        }),
      );
    },
    close: () => pg.close(),
  };
}

const g = globalThis as typeof globalThis & { __bxDb?: Promise<Db> };

/**
 * One database handle per process. Development and tests use PGlite (embedded PostgreSQL);
 * production points the same DAL at managed PostgreSQL in Frankfurt (ADR-001, ADR-003).
 */
export function getDb(): Promise<Db> {
  if (!g.__bxDb) {
    g.__bxDb = (async () => {
      if (process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL adapter not provisioned in this build; see docs/adr/ADR-003-database.md");
      }
      const pg = await openPglite(config.dbMode === "memory" ? null : path.join(config.dataDir, "pg"));
      await migrate(pg);
      return wrap(pg);
    })();
    g.__bxDb.catch(() => {
      g.__bxDb = undefined;
    });
  }
  return g.__bxDb;
}

/** Test helper: close and forget the current handle. */
export async function resetDbForTests(): Promise<void> {
  if (g.__bxDb) {
    const db = await g.__bxDb;
    await db.close();
    g.__bxDb = undefined;
  }
}
