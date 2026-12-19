import { describe, expect, it } from "bun:test";
import * as schema from "../src/db/schema";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const mine = (body: unknown, headers: Record<string, string>) => ({
  method: "POST",
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("isolation between users", () => {
  it("GET /api/me returns each caller's own account, never the other's", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");

    const asAlice = await (await app.request("/api/me", { headers: authAs(alice) })).json();
    const asBob = await (await app.request("/api/me", { headers: authAs(bob) })).json();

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

    expect((await app.request("/api/me", { headers: authAs(alice) })).status).toBe(401);
    expect((await app.request("/api/me", { headers: authAs(bob) })).status).toBe(200);
  });

  it("deleting an account removes only the caller's user and data", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");
    await app.request("/api/cards", mine(minedWord(), authAs(bob)));

    const res = await app.request(
      "/api/auth/delete-user",
      mine({}, { ...authAs(alice), origin: "http://localhost:3000" }),
    );

    expect(res.status).toBe(200);
    expect((await app.request("/api/me", { headers: authAs(alice) })).status).toBe(401);
    expect((await app.request("/api/me", { headers: authAs(bob) })).status).toBe(200);
    const bobsCards = await (await app.request("/api/cards", { headers: authAs(bob) })).json();
    expect(bobsCards.cards).toHaveLength(1);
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
    expect((await app.request("/api/me", { headers: authAs({ token: "old-token" }) })).status).toBe(401);
  });

  it("never lists another user's cards, by item or as due", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");
    await app.request("/api/cards", mine(minedWord(), authAs(alice)));

    const byItem = await (
      await app.request("/api/cards?itemId=jmdict:1467640", { headers: authAs(bob) })
    ).json();
    const all = await (await app.request("/api/cards", { headers: authAs(bob) })).json();
    const due = await (await app.request("/api/cards/due", { headers: authAs(bob) })).json();

    expect(byItem.cards).toEqual([]);
    expect(all.cards).toEqual([]);
    expect(due.cards).toEqual([]);
  });

  it("gives each user their own card for the same word", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");

    const forAlice = await app.request("/api/cards", mine(minedWord(), authAs(alice)));
    const forBob = await app.request(
      "/api/cards",
      mine(minedWord({ sentence: "猫だ" }), authAs(bob)),
    );

    expect(forAlice.status).toBe(201);
    expect(forBob.status).toBe(201);
    expect((await forBob.json()).card.sentence).toBe("猫だ");
  });

  it("refuses to review another user's card and leaves its schedule alone", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    const bob = await createUserWithSession(db, "Bob");
    const { card } = await (await app.request("/api/cards", mine(minedWord(), authAs(alice)))).json();

    const res = await app.request("/api/reviews", mine({ cardId: card.id, rating: 4 }, authAs(bob)));

    expect(res.status).toBe(404);
    expect(await db.select().from(schema.reviewLog)).toEqual([]);
    const due = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();
    expect(due.cards.map((c: { id: string }) => c.id)).toEqual([card.id]);
  });
});
