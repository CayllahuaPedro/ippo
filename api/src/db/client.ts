import { Pool as NeonPool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { drizzle as drizzleNodePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { PgliteDatabase } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

export type DatabaseDriver = "neon" | "node-postgres";

export const databaseDriverFor = (url: string): DatabaseDriver =>
  new URL(url).hostname.endsWith(".neon.tech") ? "neon" : "node-postgres";

const logIdleConnectionError = (error: Error) => {
  console.error("[api] idle database connection failed", error);
};

const createServerDb = (url: string) => {
  if (databaseDriverFor(url) === "neon") {
    const pool = new NeonPool({ connectionString: url });
    pool.on("error", logIdleConnectionError);
    return drizzleNeon({ client: pool, schema });
  }
  const pool = new Pool({ connectionString: url });
  pool.on("error", logIdleConnectionError);
  return drizzleNodePg({ client: pool, schema });
};

export async function isDatabaseReachable(db: Database): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch (error) {
    console.error("[api] database check failed", error);
    return false;
  }
}

export type Database =
  | NeonDatabase<typeof schema>
  | NodePgDatabase<typeof schema>
  | PgliteDatabase<typeof schema>;

export { createServerDb };
