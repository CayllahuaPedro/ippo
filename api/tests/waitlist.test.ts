import { describe, expect, it } from "bun:test";
import { waitlist } from "../src/db/schema";
import { createTestEnvironment } from "./support";

type App = Awaited<ReturnType<typeof createTestEnvironment>>["app"];

const join = (app: App, body: unknown) =>
  app.request("/api/waitlist", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000" },
    body: JSON.stringify(body),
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
