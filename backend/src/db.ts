import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { BACKEND_ROOT } from "./config";

const MIGRATIONS_DIR = path.resolve(BACKEND_ROOT, "../migrations");

const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<PGlite> };

function databaseUrl(): string {
  return process.env.DATABASE_URL?.trim() ?? "";
}

function isPublishedApp(): boolean {
  return (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
}

function useTestPglite(): boolean {
  return process.env.AGENTTRUST_PGLITE === "1";
}

export function isDatabaseEnabled(): boolean {
  return databaseUrl() !== "" || isPublishedApp() || useTestPglite();
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (!isDatabaseEnabled()) {
    return [];
  }
  const url = databaseUrl();
  if (url !== "") {
    cache.dbPool ??= new pg.Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("localhost") || url.includes("127.0.0.1") ? undefined : { rejectUnauthorized: true },
    });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  const building =
    process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (isPublishedApp() && !building && !useTestPglite()) {
    throw new Error("DATABASE_URL is not set: declare the database in cursor-app.json and publish again");
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

export async function closeDatabaseForTests(): Promise<void> {
  if (cache.dbPool) {
    await cache.dbPool.end().catch(() => undefined);
    cache.dbPool = undefined;
  }
  if (cache.dbLocal) {
    const db = await cache.dbLocal.catch(() => undefined);
    cache.dbLocal = undefined;
    await db?.close().catch(() => undefined);
  }
}

async function startLocal(): Promise<PGlite> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir =
    useTestPglite() || process.env.NODE_ENV === "production"
      ? undefined
      : path.join(BACKEND_ROOT, ".pglite");
  const db = new PGlite(dataDir);
  try {
    await db.exec("create table if not exists schema_migrations (name text primary key)");
    const done = new Set(
      (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((r) => r.name),
    );
    const files = (await readdir(MIGRATIONS_DIR).catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files.filter((f) => !done.has(f))) {
      const migration = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      await db.transaction(async (tx) => {
        await tx.exec(migration);
        await tx.query("insert into schema_migrations (name) values ($1)", [file]);
      });
    }
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}
