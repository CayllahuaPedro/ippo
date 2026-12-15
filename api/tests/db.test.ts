import { describe, expect, it, spyOn } from "bun:test";
import { sql } from "drizzle-orm";
import {
  createServerDb,
  databaseDriverFor,
  isDatabaseReachable,
} from "../src/db/client";
import { createTestDb } from "../src/db/test-db";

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

describe("databaseDriverFor", () => {
  it.each([
    "postgresql://ippo:secret@ep-quiet-sky-123456.us-east-2.aws.neon.tech/ippo?sslmode=require",
    "postgresql://ippo:secret@ep-quiet-sky-123456-pooler.eu-central-1.aws.neon.tech/ippo?sslmode=require",
  ])("talks to Neon over its serverless driver: %s", (url) => {
    expect(databaseDriverFor(url)).toBe("neon");
  });

  it.each([
    "postgres://ippo:ippo@localhost:5432/ippo",
    "postgres://ippo:ippo@db.example.com:5432/ippo",
    "postgres://ippo:ippo@neon.tech.example.com/ippo",
  ])("talks to any other Postgres over node-postgres: %s", (url) => {
    expect(databaseDriverFor(url)).toBe("node-postgres");
  });
});
