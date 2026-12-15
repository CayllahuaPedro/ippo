import { describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const json = (body: unknown, headers: Record<string, string>) => ({
  method: "POST",
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

async function deckWithOneCard() {
  let clock = new Date("2026-12-14T10:00:00Z");
  const env = await createTestEnvironment({ now: () => clock });
  const alice = await createUserWithSession(env.db);
  const { card } = await (await env.app.request("/api/cards", json(minedWord(), authAs(alice)))).json();
  const advance = (ms: number) => (clock = new Date(clock.getTime() + ms));
  return { ...env, alice, card, advance };
}

describe("POST /api/reviews", () => {
  it("rejects a request without a session", async () => {
    const { app, card } = await deckWithOneCard();
    expect((await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, {}))).status).toBe(401);
  });

  it("logs the review and reschedules the card in the future", async () => {
    const { app, db, alice, card } = await deckWithOneCard();

    const res = await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, authAs(alice)));

    expect(res.status).toBe(201);
    const { schedule } = await res.json();
    expect(new Date(schedule.due).getTime()).toBeGreaterThan(Date.parse("2026-12-14T10:00:00Z"));
    expect(schedule.reps).toBe(1);

    const logs = await db.select().from(schema.reviewLog).where(eq(schema.reviewLog.cardId, card.id));
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ userId: alice.id, rating: 3, elapsedDays: 0 });

    const [stored] = await db
      .select()
      .from(schema.cardSchedule)
      .where(eq(schema.cardSchedule.cardId, card.id));
    expect(stored!.due.toISOString()).toBe(schedule.due);
  });

  it("takes a reviewed card out of the due list until it is due again", async () => {
    const { app, alice, card, advance } = await deckWithOneCard();
    const due = async () =>
      (await (await app.request("/api/cards/due", { headers: authAs(alice) })).json()) as {
        cards: { id: string }[];
        nextDueAt: string | null;
      };

    await app.request("/api/reviews", json({ cardId: card.id, rating: 4 }, authAs(alice)));
    const after = await due();
    expect(after.cards).toEqual([]);
    expect(after.nextDueAt).not.toBeNull();

    advance(Date.parse(after.nextDueAt!) - Date.parse("2026-12-14T10:00:00Z"));
    expect((await due()).cards.map((c) => c.id)).toEqual([card.id]);
  });

  it("brings a forgotten card back sooner than a remembered one", async () => {
    const forgotten = await deckWithOneCard();
    const remembered = await deckWithOneCard();
    const review = async (env: typeof forgotten, rating: number) =>
      (
        await (
          await env.app.request("/api/reviews", json({ cardId: env.card.id, rating }, authAs(env.alice)))
        ).json()
      ).schedule.due as string;

    expect(Date.parse(await review(forgotten, 1))).toBeLessThan(
      Date.parse(await review(remembered, 3)),
    );
  });

  it("counts the days since the previous review", async () => {
    const { app, db, alice, card, advance } = await deckWithOneCard();
    await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, authAs(alice)));
    advance(2 * 86_400_000);
    await app.request("/api/reviews", json({ cardId: card.id, rating: 3 }, authAs(alice)));

    const logs = await db.select().from(schema.reviewLog).where(eq(schema.reviewLog.cardId, card.id));
    expect(logs.map((l) => l.elapsedDays).toSorted()).toEqual([0, 2]);
  });

  it.each([0, 5, "good"])("rejects the rating %p", async (rating) => {
    const { app, alice, card } = await deckWithOneCard();
    const res = await app.request("/api/reviews", json({ cardId: card.id, rating }, authAs(alice)));
    expect(res.status).toBe(400);
  });

  it("answers 404 for a card that does not exist", async () => {
    const { app, alice } = await deckWithOneCard();
    const res = await app.request("/api/reviews", json({ cardId: "nope", rating: 3 }, authAs(alice)));
    expect(res.status).toBe(404);
  });
});
