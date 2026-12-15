import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { z } from "zod";
import { MIGRATIONS_FOLDER } from "./migrations-folder";

const url = z.url().parse(process.env.DATABASE_URL, { error: () => "DATABASE_URL must be a Postgres URL" });
const pool = new Pool({ connectionString: url });
await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_FOLDER });
await pool.end();
console.log("[api] migrations applied");
