import { describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import type { Database } from "../src/db/client";
import * as schema from "../src/db/schema";
import { deckIdOfCard } from "../src/deck";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

type App = Awaited<ReturnType<typeof createTestEnvironment>>["app"];

const json = (body: unknown, headers: Record<string, string>, method = "POST") => ({
  method,
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

const deleteAccount = (app: App, user: { token: string }) =>
  app.request("/api/auth/delete-user", json({}, { ...authAs(user), origin: "http://localhost:3000" }));

async function giveStudyHistory(app: App, db: Database, user: { id: string; token: string }) {
  const { card } = await (await app.request("/api/cards", json(minedWord(), authAs(user)))).json();
  await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, authAs(user)));
  const deckId = deckIdOfCard({ kind: "youtube", url: minedWord().source.url });
  await app.request(`/api/decks/${deckId}/options`, json({ newPerDay: 5, showTimer: true }, authAs(user), "PUT"));
  await db.insert(schema.account).values({
    id: crypto.randomUUID(),
    accountId: "google-id",
    providerId: "google",
    userId: user.id,
  });
  await db.insert(schema.card).values({
    id: crypto.randomUUID(),
    userId: user.id,
    itemId: "jmdict:1",
    word: "犬",
    reading: "いぬ",
    gloss: "dog",
    sentence: "犬だ",
    sourceKind: "web",
    sourceTitle: "Dogs",
    sourceUrl: "https://example.com",
    deletedAt: new Date(),
  });
}

async function rowsOf(db: Database, userId: string) {
  const cards = await db.select({ id: schema.card.id }).from(schema.card).where(eq(schema.card.userId, userId));
  const schedules = await db.select().from(schema.cardSchedule);
  return {
    users: await db.select().from(schema.user).where(eq(schema.user.id, userId)),
    sessions: await db.select().from(schema.session).where(eq(schema.session.userId, userId)),
    accounts: await db.select().from(schema.account).where(eq(schema.account.userId, userId)),
    cards,
    schedules: schedules.filter((s) => cards.some((c) => c.id === s.cardId)),
    reviews: await db.select().from(schema.reviewLog).where(eq(schema.reviewLog.userId, userId)),
    deckOptions: await db.select().from(schema.deckOptions).where(eq(schema.deckOptions.userId, userId)),
  };
}

describe("deleting an account", () => {
  it("erases the user and every row that belongs to them, soft-deleted cards included", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    await giveStudyHistory(app, db, alice);
    const before = await rowsOf(db, alice.id);
    expect(before.cards).toHaveLength(2);
    expect(before.schedules).toHaveLength(1);
    expect(before.reviews).toHaveLength(1);
    expect(before.deckOptions).toHaveLength(1);

    const res = await deleteAccount(app, alice);

    expect(res.status).toBe(200);
    expect(await rowsOf(db, alice.id)).toEqual({
      users: [],
      sessions: [],
      accounts: [],
      cards: [],
      schedules: [],
      reviews: [],
      deckOptions: [],
    });
    expect((await app.request("/api/me", { headers: authAs(alice) })).status).toBe(401);
  });

  it("asks for a fresh sign-in when the session is older than a day", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db, "Alice");
    await db
      .update(schema.session)
      .set({ createdAt: new Date(Date.now() - 2 * 86_400_000) })
      .where(eq(schema.session.userId, alice.id));

    const res = await deleteAccount(app, alice);

    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("SESSION_EXPIRED");
    expect(await db.select().from(schema.user).where(eq(schema.user.id, alice.id))).toHaveLength(1);
  });

  it("refuses without a session", async () => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/auth/delete-user", json({}, { origin: "http://localhost:3000" }));
    expect(res.status).toBe(401);
  });
});
