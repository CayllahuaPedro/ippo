import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Auth } from "../auth";
import type * as schema from "../db/schema";

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

export type RouteDeps = {
  auth: Auth;
  db: AppDatabase;
  now: () => Date;
};
