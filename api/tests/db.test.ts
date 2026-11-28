import { describe, expect, it, spyOn } from "bun:test";
import { sql } from "drizzle-orm";
import {
  createServerDb,
  createTestDb,
  isDatabaseReachable,
} from "../src/db/client";

describe("database", () => {
  it("creates a migrated in-memory database for tests", async () => {
    const db = await createTestDb();
    await db.execute(sql`select 1 from drizzle.__drizzle_migrations`);
    expect(await isDatabaseReachable(db)).toBe(true);
  });

  it("reports an unreachable server as down instead of throwing", async () => {
    const logged = spyOn(console, "error").mockImplementation(() => {});
    const db = createServerDb("postgres://ippo:ippo@localhost:1/ippo");
    expect(await isDatabaseReachable(db)).toBe(false);
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });
});
