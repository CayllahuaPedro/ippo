import { describe, expect, it } from "bun:test";
import { rateLimit } from "../src/db/schema";
import { createTestDb } from "../src/db/test-db";
import { clientIp, consume, hashIp, pruneRateLimits, refund } from "../src/rate-limit";

const limit = { max: 3, windowMs: 60_000 };
const t0 = new Date("2026-12-16T03:00:00Z");
const after = (ms: number) => new Date(t0.getTime() + ms);

describe("consume", () => {
  it("allows up to max hits in a window, then refuses", async () => {
    const db = await createTestDb();
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await consume(db, "k", limit, after(i * 1000))).allowed);
    expect(results).toEqual([true, true, true, false]);
  });

  it("starts a fresh window once the old one has passed", async () => {
    const db = await createTestDb();
    for (let i = 0; i < 4; i++) await consume(db, "k", limit, t0);
    expect((await consume(db, "k", limit, after(limit.windowMs))).allowed).toBe(true);
    const [row] = await db.select().from(rateLimit);
    expect(row.count).toBe(1);
    expect(row.windowStart).toEqual(after(limit.windowMs));
  });

  it("keeps keys apart", async () => {
    const db = await createTestDb();
    for (let i = 0; i < 4; i++) await consume(db, "a", limit, t0);
    expect((await consume(db, "b", limit, t0)).allowed).toBe(true);
  });

  it("shares one count across concurrent hits", async () => {
    const db = await createTestDb();
    const results = await Promise.all(Array.from({ length: 6 }, () => consume(db, "k", limit, t0)));
    expect(results.filter((usage) => usage.allowed)).toHaveLength(limit.max);
  });

  it("reports what is left and when the window ends", async () => {
    const db = await createTestDb();
    expect(await consume(db, "k", limit, t0)).toEqual({ allowed: true, remaining: 2, retryAfter: 60 });
    expect(await consume(db, "k", limit, after(10_500))).toEqual({ allowed: true, remaining: 1, retryAfter: 50 });
  });

  it("does not count refused hits", async () => {
    const db = await createTestDb();
    for (let i = 0; i < 6; i++) await consume(db, "k", limit, t0);
    expect(await consume(db, "k", limit, after(1000))).toEqual({ allowed: false, remaining: 0, retryAfter: 59 });
    await refund(db, "k");
    expect((await consume(db, "k", limit, after(2000))).allowed).toBe(true);
  });

  it("never refunds below zero", async () => {
    const db = await createTestDb();
    await consume(db, "k", limit, t0);
    await refund(db, "k");
    await refund(db, "k");
    expect((await consume(db, "k", limit, t0)).remaining).toBe(2);
  });
});

describe("pruneRateLimits", () => {
  it("drops counters older than a day and keeps recent ones", async () => {
    const db = await createTestDb();
    await consume(db, "old", limit, t0);
    await consume(db, "new", limit, after(86_400_000));
    await pruneRateLimits(db, after(86_400_001));
    expect((await db.select().from(rateLimit)).map((row) => row.key)).toEqual(["new"]);
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for entry", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("falls back to x-real-ip, then to a shared bucket", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.9" }))).toBe("198.51.100.9");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("hashIp", () => {
  it("is stable for one secret, differs across secrets, and hides the IP", async () => {
    const a = await hashIp("203.0.113.7", "secret-one");
    expect(await hashIp("203.0.113.7", "secret-one")).toBe(a);
    expect(await hashIp("203.0.113.7", "secret-two")).not.toBe(a);
    expect(a).not.toContain("203");
  });
});
