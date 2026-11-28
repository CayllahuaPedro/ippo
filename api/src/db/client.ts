import { SQL } from "bun";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import {
  drizzle as drizzleBunSql,
  type BunSQLDatabase,
} from "drizzle-orm/bun-sql";
import {
  drizzle as drizzlePglite,
  type PgliteDatabase,
} from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

const createServerDb = (url: string) => {
  return drizzleBunSql({ client: new SQL(url), schema });
};

async function createTestDb(): Promise<Database> {
  const db = drizzlePglite({ client: new PGlite(), schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
}

export async function isDatabaseReachable(db: Database): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch (error) {
    console.error("[api] database check failed", error);
    return false;
  }
}

export type Database = BunSQLDatabase<typeof schema> | PgliteDatabase<typeof schema>;
export const MIGRATIONS_FOLDER = new URL("../../drizzle", import.meta.url).pathname;

export { createServerDb, createTestDb };
