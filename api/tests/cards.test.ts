import { describe, expect, it } from "bun:test";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const post = (body: unknown, headers: Record<string, string>) => ({
  method: "POST",
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

describe("POST /api/cards", () => {
  it("rejects a request without a session", async () => {
    const { app } = await createTestEnvironment();
    expect((await app.request("/api/cards", post(minedWord(), {}))).status).toBe(401);
  });

  it("turns a mined word into a card with its sentence and source", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);

    const res = await app.request("/api/cards", post(minedWord(), authAs(alice)));

    expect(res.status).toBe(201);
    const { card } = await res.json();
    expect(card).toMatchObject({
      itemId: "jmdict:1467640",
      word: "猫",
      reading: "ねこ",
      gloss: "cat",
      sentence: "猫が好きです",
      source: {
        kind: "youtube",
        title: "Cats of Tokyo",
        url: "https://www.youtube.com/watch?v=abc",
        position: "83",
      },
    });
    expect(card.id).toBeString();
  });

  it("returns the existing card when the word is already in the deck", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);

    const first = await (await app.request("/api/cards", post(minedWord(), authAs(alice)))).json();
    const again = await app.request(
      "/api/cards",
      post(minedWord({ sentence: "また猫だ" }), authAs(alice)),
    );

    expect(again.status).toBe(200);
    const { card } = await again.json();
    expect(card.id).toBe(first.card.id);
    expect(card.sentence).toBe("猫が好きです");
  });

  it("makes a new card due right away", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);
    await app.request("/api/cards", post(minedWord(), authAs(alice)));

    const { cards } = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();

    expect(cards.map((c: { word: string }) => c.word)).toEqual(["猫"]);
  });

  it.each([
    ["an item id outside JMdict", { itemId: "custom:1" }],
    ["an empty word", { word: "" }],
    ["an unknown source", { source: { kind: "tiktok", title: "x", url: "https://x.test", position: null } }],
    ["a source URL that is not a URL", { source: { kind: "web", title: "x", url: "nope", position: null } }],
  ])("rejects %s", async (_, override) => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);
    const res = await app.request("/api/cards", post(minedWord(override), authAs(alice)));
    expect(res.status).toBe(400);
  });
});

describe("GET /api/cards", () => {
  it("finds the card for an item, or nothing", async () => {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);
    await app.request("/api/cards", post(minedWord(), authAs(alice)));

    const found = await (
      await app.request("/api/cards?itemId=jmdict:1467640", { headers: authAs(alice) })
    ).json();
    const missing = await (
      await app.request("/api/cards?itemId=jmdict:1", { headers: authAs(alice) })
    ).json();

    expect(found.cards.map((c: { word: string }) => c.word)).toEqual(["猫"]);
    expect(missing.cards).toEqual([]);
  });
});

describe("GET /cards/due", () => {
  it("tells the state of each card and when each grade would bring it back", async () => {
    const at = new Date("2026-12-14T10:00:00Z");
    const { app, db } = await createTestEnvironment({ now: () => at });
    const alice = await createUserWithSession(db);
    await app.request("/api/cards", post(minedWord(), authAs(alice)));

    const { cards } = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();

    expect(cards[0].state).toBe("new");
    const intervals = cards[0].intervals as Record<"1" | "2" | "3" | "4", string>;
    const times = (["1", "2", "3", "4"] as const).map((grade) => Date.parse(intervals[grade]));
    expect(times.every((t) => t > at.getTime())).toBe(true);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBeLessThan(times[3]!);
  });

  it("previews the same due time the review then schedules", async () => {
    const at = new Date("2026-12-14T10:00:00Z");
    const { app, db } = await createTestEnvironment({ now: () => at });
    const alice = await createUserWithSession(db);
    await app.request("/api/cards", post(minedWord(), authAs(alice)));
    const { cards } = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();

    const res = await app.request("/api/reviews", post({ cardId: cards[0].id, rating: 3 }, authAs(alice)));
    const { schedule } = await res.json();

    expect(schedule.due).toBe(cards[0].intervals["3"]);
  });

  it("marks a card that was just forgotten as learning", async () => {
    let at = new Date("2026-12-14T10:00:00Z");
    const { app, db } = await createTestEnvironment({ now: () => at });
    const alice = await createUserWithSession(db);
    const { card } = await (await app.request("/api/cards", post(minedWord(), authAs(alice)))).json();

    const res = await app.request("/api/reviews", post({ cardId: card.id, rating: 1 }, authAs(alice)));
    at = new Date((await res.json()).schedule.due);
    const { cards } = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();

    expect(cards.map((c: { state: string }) => c.state)).toEqual(["learning"]);
  });
});
