import { describe, expect, it } from "bun:test";
import { createTestEnvironment, createUserWithSession } from "./support";

describe("GET /api/me", () => {
  it("rejects a request without a session", async () => {
    const { app } = await createTestEnvironment();
    expect((await app.request("/api/me")).status).toBe(401);
  });

  it("rejects an unknown token", async () => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/me", { headers: { authorization: "Bearer made-up" } });
    expect(res.status).toBe(401);
  });

  it("returns the signed-in user for a bearer token", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);
    const res = await app.request("/api/me", { headers: { authorization: `Bearer ${alice.token}` } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id: alice.id, name: alice.name, email: alice.email, image: null });
  });
});

describe("POST /api/auth/sign-in/social", () => {
  it("sends the browser to Google", async () => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/auth/sign-in/social", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ provider: "google", callbackURL: "http://localhost:3000" }),
    });
    expect((await res.json()).url).toStartWith("https://accounts.google.com/");
  });
});