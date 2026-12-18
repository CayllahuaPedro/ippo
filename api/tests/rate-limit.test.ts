import { describe, expect, it } from "bun:test";
import { createTestEnvironment } from "./support";

const signIn = (app: Awaited<ReturnType<typeof createTestEnvironment>>["app"], ip: string) =>
  app.request("/api/auth/sign-in/social", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", "x-forwarded-for": ip },
    body: JSON.stringify({ provider: "google", callbackURL: "http://localhost:3000" }),
  });

describe("rate limiting", () => {
  it("blocks the 11th sign-in attempt in a minute from the same IP", async () => {
    const { app } = await createTestEnvironment();
    for (let i = 0; i < 10; i++) expect((await signIn(app, "1.2.3.4")).status).toBe(200);
    expect((await signIn(app, "1.2.3.4")).status).toBe(429);
  });

  it("counts each IP separately", async () => {
    const { app } = await createTestEnvironment();
    for (let i = 0; i < 11; i++) await signIn(app, "1.2.3.4");
    expect((await signIn(app, "5.6.7.8")).status).toBe(200);
  });

  it("keeps the count in the database, so a new instance on it still blocks", async () => {
    const first = await createTestEnvironment();
    for (let i = 0; i < 10; i++) await signIn(first.app, "9.9.9.9");
    const sameDatabase = await createTestEnvironment({ database: first.db });
    const otherDatabase = await createTestEnvironment();
    expect((await signIn(sameDatabase.app, "9.9.9.9")).status).toBe(429);
    expect((await signIn(otherDatabase.app, "9.9.9.9")).status).toBe(200);
  });
});