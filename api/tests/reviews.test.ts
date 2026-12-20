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
    const { schedule, reviewId } = await res.json();
    expect(typeof reviewId).toBe("string");
    expect(new Date(schedule.due).getTime()).toBeGreaterThan(Date.parse("2026-12-14T10:00:00Z"));
    expect(schedule.reps).toBe(1);

    const logs = await db.select().from(schema.reviewLog).where(eq(schema.reviewLog.cardId, card.id));
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ id: reviewId, userId: alice.id, rating: 3, elapsedDays: 0 });
    expect(logs[0]!.previousSchedule!.reps).toBe(0);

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

describe("POST /api/reviews/:id/undo", () => {
  const scheduleOf = async (db: Awaited<ReturnType<typeof deckWithOneCard>>["db"], cardId: string) => {
    const [row] = await db.select().from(schema.cardSchedule).where(eq(schema.cardSchedule.cardId, cardId));
    return row!;
  };
  const rate = async (env: Awaited<ReturnType<typeof deckWithOneCard>>, rating = 3) =>
    (await (
      await env.app.request("/api/reviews", json({ cardId: env.card.id, rating }, authAs(env.alice)))
    ).json()) as { reviewId: string };
  const undo = (env: Awaited<ReturnType<typeof deckWithOneCard>>, reviewId: string, user = env.alice) =>
    env.app.request(`/api/reviews/${reviewId}/undo`, json({}, authAs(user)));

  it("restores the schedule from before the review", async () => {
    const env = await deckWithOneCard();
    const before = await scheduleOf(env.db, env.card.id);
    const { reviewId } = await rate(env);

    const res = await undo(env, reviewId);

    expect(res.status).toBe(200);
    expect((await res.json()).schedule).toEqual({ due: before.due.toISOString(), state: "new" });
    expect(await scheduleOf(env.db, env.card.id)).toEqual(before);
    const logs = await env.db.select().from(schema.reviewLog).where(eq(schema.reviewLog.cardId, env.card.id));
    expect(logs).toEqual([]);
  });

  it("rejects undoing a review that is not the card's latest", async () => {
    const env = await deckWithOneCard();
    const first = await rate(env);
    env.advance(86_400_000);
    await rate(env);
    const latest = await scheduleOf(env.db, env.card.id);

    const res = await undo(env, first.reviewId);

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "not undoable" });
    expect(await scheduleOf(env.db, env.card.id)).toEqual(latest);
  });

  it("rejects undoing a log without a snapshot", async () => {
    const env = await deckWithOneCard();
    const id = crypto.randomUUID();
    await env.db.insert(schema.reviewLog).values({
      id,
      cardId: env.card.id,
      userId: env.alice.id,
      rating: 3,
      reviewedAt: new Date("2026-12-14T10:00:00Z"),
      elapsedDays: 0,
      scheduledDays: 0,
      previousSchedule: null,
    });

    expect((await undo(env, id)).status).toBe(409);
  });

  it("hides another user's review", async () => {
    const env = await deckWithOneCard();
    const bob = await createUserWithSession(env.db, "Bob");
    const { reviewId } = await rate(env);

    expect((await undo(env, reviewId, bob)).status).toBe(404);
  });
});
