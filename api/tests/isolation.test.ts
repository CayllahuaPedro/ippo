import { describe, expect, it } from "bun:test";
import * as schema from "../src/db/schema";
import { authAs, createTestEnvironment, createUserWithSession } from "./support";

describe("isolation between users", () => {
  it("GET /me returns each caller's own account, never the other's", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");

    const asAlice = await (await app.request("/me", { headers: authAs(alice) })).json();
    const asBob = await (await app.request("/me", { headers: authAs(bob) })).json();

    expect(asAlice.id).toBe(alice.id);
    expect(asBob.id).toBe(bob.id);
  });

  it("signing out revokes only the caller's session", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");

    const out = await app.request("/api/auth/sign-out", {
      method: "POST",
      headers: { ...authAs(alice), origin: "http://localhost:3000" },
    });
    expect(out.status).toBe(200);

    expect((await app.request("/me", { headers: authAs(alice) })).status).toBe(401);
    expect((await app.request("/me", { headers: authAs(bob) })).status).toBe(200);
  });

  it("rejects an expired session", async () => {
    const { app, db } = await createTestEnvironment();
    await db.insert(schema.user).values({ id: "old", name: "Old", email: "old@example.com" });
    await db.insert(schema.session).values({
      id: "old-session",
      token: "old-token",
      userId: "old",
      expiresAt: new Date(Date.now() - 1000),
    });
    expect((await app.request("/me", { headers: authAs({ token: "old-token" }) })).status).toBe(401);
  });
});