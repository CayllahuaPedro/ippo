import { describe, expect, it } from "bun:test";
import { rateLimit, waitlist } from "../src/db/schema";
import { PER_IP } from "../src/routes/waitlist";
import type { VerifyCaptcha } from "../src/captcha";
import { createTestEnvironment, PASSING_CAPTCHA } from "./support";

type App = Awaited<ReturnType<typeof createTestEnvironment>>["app"];

const join = (
  app: App,
  body: unknown,
  { ip = "203.0.113.7", origin = "http://localhost:3000" }: { ip?: string; origin?: string | null } = {},
) =>
  app.request("/api/waitlist", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
      ...(origin !== null && { origin }),
    },
    body: typeof body === "string" ? body : JSON.stringify({ captchaToken: PASSING_CAPTCHA, ...(body as object) }),
  });

describe("POST /api/waitlist", () => {
  it("stays closed and stores nothing unless the waitlist is open", async () => {
    const { app, db } = await createTestEnvironment();
    const response = await join(app, { email: "ana@mail.com", locale: "es" });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "closed" });
    expect(await db.select().from(waitlist)).toEqual([]);
  });

  it("stores a sign-up with its locale when open", async () => {
    const at = new Date("2026-12-16T03:00:00Z");
    const { app, db } = await createTestEnvironment({ waitlistOpen: true, now: () => at });
    const response = await join(app, { email: "ana@mail.com", locale: "es" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "joined" });
    expect(await db.select().from(waitlist)).toEqual([
      { email: "ana@mail.com", locale: "es", createdAt: at },
    ]);
  });

  it("normalises the email so case and spaces don't create duplicates", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    await join(app, { email: "  Ana@Mail.com ", locale: "en" });
    await join(app, { email: "ana@mail.com", locale: "en" });
    const rows = await db.select().from(waitlist);
    expect(rows.map((row) => row.email)).toEqual(["ana@mail.com"]);
  });

  it("answers a repeat sign-up like a new one and keeps the first row", async () => {
    const first = new Date("2026-12-16T03:00:00Z");
    let at = first;
    const { app, db } = await createTestEnvironment({ waitlistOpen: true, now: () => at });
    await join(app, { email: "ana@mail.com", locale: "es" });
    at = new Date("2026-12-20T03:00:00Z");
    const again = await join(app, { email: "ana@mail.com", locale: "en" });
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ status: "joined" });
    expect(await db.select().from(waitlist)).toEqual([
      { email: "ana@mail.com", locale: "es", createdAt: first },
    ]);
  });

  it("rejects an invalid email or locale without storing it", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    for (const body of [
      { email: "not-an-email", locale: "en" },
      { email: "ana@mail.com", locale: "fr" },
      { email: `${"a".repeat(250)}@mail.com`, locale: "en" },
      { locale: "en" },
    ]) {
      const response = await join(app, body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    expect(await db.select().from(waitlist)).toEqual([]);
  });

  it("needs no session", async () => {
    const { app } = await createTestEnvironment({ waitlistOpen: true });
    const response = await join(app, { email: "ana@mail.com", locale: "en" });
    expect(response.status).toBe(200);
  });
});

describe("POST /api/waitlist abuse controls", () => {
  it("refuses posts from another origin, or with no origin, before touching the database", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    for (const origin of ["https://evil.example", "chrome-extension://abcdefghijklmnop", null]) {
      const response = await join(app, { email: "ana@mail.com", locale: "en" }, { origin });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "forbidden" });
    }
    expect(await db.select().from(waitlist)).toEqual([]);
    expect(await db.select().from(rateLimit)).toEqual([]);
  });

  it("answers a filled honeypot as if it joined, but stores nothing", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    const response = await join(app, { email: "bot@spam.com", locale: "en", company: "Spam Inc" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "joined" });
    expect(await db.select().from(waitlist)).toEqual([]);
  });

  it("limits each IP, counting invalid attempts too", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    for (let i = 0; i < PER_IP.max - 1; i++) {
      expect((await join(app, { email: "nope", locale: "en" })).status).toBe(400);
    }
    expect((await join(app, { email: "ana@mail.com", locale: "en" })).status).toBe(200);
    const blocked = await join(app, { email: "eve@mail.com", locale: "en" });
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: "rate_limited" });
    expect((await db.select().from(waitlist)).map((row) => row.email)).toEqual(["ana@mail.com"]);
  });

  it("counts each IP separately", async () => {
    const { app } = await createTestEnvironment({ waitlistOpen: true });
    for (let i = 0; i <= PER_IP.max; i++) await join(app, { email: "nope", locale: "en" });
    const other = await join(app, { email: "ana@mail.com", locale: "en" }, { ip: "198.51.100.9" });
    expect(other.status).toBe(200);
  });

  it("never stores a raw IP", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    await join(app, { email: "ana@mail.com", locale: "en" }, { ip: "203.0.113.7" });
    const keys = (await db.select().from(rateLimit)).map((row) => row.key);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(key).not.toContain("203.0.113.7");
  });

  it("rejects bodies over 4 KB", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    const body = JSON.stringify({ email: "ana@mail.com", locale: "en", company: "x".repeat(5000) });
    const response = await join(app, body);
    expect(response.status).toBe(413);
    expect(await db.select().from(waitlist)).toEqual([]);
  });
});

describe("POST /api/waitlist captcha", () => {
  it("refuses a sign-up without a captcha token", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    const response = await join(app, { email: "ana@mail.com", locale: "en", captchaToken: undefined });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "captcha" });
    expect(await db.select().from(waitlist)).toEqual([]);
  });

  it("refuses a sign-up whose captcha fails", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    const response = await join(app, { email: "ana@mail.com", locale: "en", captchaToken: "forged" });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "captcha" });
    expect(await db.select().from(waitlist)).toEqual([]);
  });

  it("verifies the token against the client's IP", async () => {
    const calls: [string, string][] = [];
    const verifyCaptcha: VerifyCaptcha = async (token, ip) => {
      calls.push([token, ip]);
      return true;
    };
    const { app } = await createTestEnvironment({ waitlistOpen: true, verifyCaptcha });
    await join(app, { email: "ana@mail.com", locale: "en" }, { ip: "198.51.100.9" });
    expect(calls).toEqual([[PASSING_CAPTCHA, "198.51.100.9"]]);
  });

  it("doesn't spend the global limit on failed captchas", async () => {
    const { app, db } = await createTestEnvironment({ waitlistOpen: true });
    await join(app, { email: "ana@mail.com", locale: "en", captchaToken: "forged" });
    const keys = (await db.select().from(rateLimit)).map((row) => row.key);
    expect(keys).not.toContain("waitlist:global");
  });

  it("skips the captcha check for a filled honeypot", async () => {
    let checked = false;
    const verifyCaptcha: VerifyCaptcha = async () => {
      checked = true;
      return true;
    };
    const { app } = await createTestEnvironment({ waitlistOpen: true, verifyCaptcha });
    const response = await join(app, { email: "bot@spam.com", locale: "en", company: "Spam Inc" });
    expect(response.status).toBe(200);
    expect(checked).toBe(false);
  });
});
