import { describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";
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

describe("the richer card fields", () => {
  const RUBY = [{ base: "猫", reading: "ねこ" }, { base: "が" }, { base: "好", reading: "す" }, { base: "きです" }];
  const rich = { pitchAccent: 1, sentenceRuby: RUBY, translation: "I like cats" };

  async function mined(override: Record<string, unknown>) {
    const { app, db } = await createTestEnvironment();
    const alice = await createUserWithSession(db);
    const res = await app.request("/api/cards", post(minedWord(override), authAs(alice)));
    const edit = async (id: string, body: unknown) =>
      (await app.request(`/api/cards/${id}`, { ...post(body, authAs(alice)), method: "PATCH" })).json();
    return { app, alice, res, card: (await res.json()).card, edit };
  }

  it("keeps pitch, furigana and translation from mining", async () => {
    const { card } = await mined(rich);
    expect(card).toMatchObject({ ...rich, notes: "" });
  });

  it("still takes a card from an extension that doesn't send them", async () => {
    const { res, card } = await mined({});
    expect(res.status).toBe(201);
    expect(card).toMatchObject({ pitchAccent: null, sentenceRuby: null, translation: "", notes: "" });
  });

  it("drops furigana that doesn't spell the sentence, but keeps the card", async () => {
    const { res, card } = await mined({ ...rich, sentenceRuby: [{ base: "犬" }] });
    expect(res.status).toBe(201);
    expect(card.sentenceRuby).toBeNull();
  });

  it("forgets furigana or pitch only when the text under it changes", async () => {
    const { card, edit } = await mined(rich);
    expect((await edit(card.id, { notes: "from ep. 3", translation: "Cats!" })).card).toMatchObject({
      ...rich,
      translation: "Cats!",
      notes: "from ep. 3",
    });
    expect((await edit(card.id, { sentence: "猫だ" })).card).toMatchObject({ sentenceRuby: null, pitchAccent: 1 });
    expect((await edit(card.id, { reading: "ネコ" })).card.pitchAccent).toBeNull();
  });

  it("finds a card by its translation or its notes", async () => {
    const { app, alice, card, edit } = await mined(rich);
    await edit(card.id, { notes: "sounds like necktie" });
    for (const q of ["like%20cats", "necktie"]) {
      const found = await (await app.request(`/api/cards?q=${q}`, { headers: authAs(alice) })).json();
      expect(found.total).toBe(1);
    }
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

describe("GET /api/cards as the card browser", () => {
  const VIDEO_B = { kind: "youtube", title: "Dogs", url: "https://www.youtube.com/watch?v=dogs", position: null };

  async function threeCards() {
    let at = new Date("2026-12-14T10:00:00Z");
    const { app, db } = await createTestEnvironment({ now: () => at });
    const alice = await createUserWithSession(db);
    const words = [
      minedWord(),
      minedWord({ itemId: "jmdict:2", word: "犬", reading: "いぬ", gloss: "Dog", sentence: "犬だ", source: VIDEO_B }),
      minedWord({ itemId: "jmdict:3", word: "割合", reading: "わりあい", gloss: "100% ratio", sentence: "", source: VIDEO_B }),
    ];
    for (const word of words) {
      await app.request("/api/cards", post(word, authAs(alice)));
      at = new Date(at.getTime() + 60_000);
    }
    const list = async (query = "", user = alice) =>
      (await app.request(`/api/cards${query}`, { headers: authAs(user) })).json();
    const wordsOf = async (query = "") => (await list(query)).cards.map((c: { word: string }) => c.word);
    return { app, db, alice, list, wordsOf };
  }

  it("lists the newest first with deck, due date and state", async () => {
    const { list, wordsOf } = await threeCards();
    expect(await wordsOf()).toEqual(["割合", "犬", "猫"]);
    const { cards, total } = await list();
    expect(total).toBe(3);
    expect(cards[2]).toMatchObject({ state: "new", flag: 0, due: "2026-12-14T10:00:00.000Z" });
    expect(cards[0].deckId).toBe(cards[1].deckId);
    expect(cards[0].deckId).not.toBe(cards[2].deckId);
  });

  it.each([
    ["the word", "犬", ["犬"]],
    ["the reading", "ねこ", ["猫"]],
    ["the meaning, in any case", "dOG", ["犬"]],
    ["the sentence", "好き", ["猫"]],
    ["a literal percent sign", "%", ["割合"]],
    ["a literal underscore", "_", []],
    ["a literal backslash", "\\", []],
  ])("searches %s", async (_, q, expected) => {
    const { wordsOf } = await threeCards();
    expect(await wordsOf(`?q=${encodeURIComponent(q)}`)).toEqual(expected);
  });

  it("filters by deck and by flag, together with the search", async () => {
    const { app, alice, list, wordsOf } = await threeCards();
    const [ratio] = (await list()).cards;
    await app.request(`/api/cards/${ratio.id}`, { ...post({ flag: 3 }, authAs(alice)), method: "PATCH" });
    expect(await wordsOf(`?deck=${ratio.deckId}`)).toEqual(["割合", "犬"]);
    expect(await wordsOf("?flag=3")).toEqual(["割合"]);
    expect(await wordsOf("?flag=0")).toEqual(["犬", "猫"]);
    expect(await wordsOf(`?deck=${ratio.deckId}&flag=0&q=dog`)).toEqual(["犬"]);
  });

  it("pages, and still counts everything that matches", async () => {
    const { list, wordsOf } = await threeCards();
    expect(await wordsOf("?limit=2")).toEqual(["割合", "犬"]);
    expect(await wordsOf("?limit=2&offset=2")).toEqual(["猫"]);
    expect((await list("?limit=1")).total).toBe(3);
  });

  it("leaves out deleted cards and other users' cards", async () => {
    const { app, db, alice, list } = await threeCards();
    const [first] = (await list()).cards;
    await app.request(`/api/cards/${first.id}`, { method: "DELETE", headers: authAs(alice) });
    expect((await list()).total).toBe(2);
    expect((await list("", await createUserWithSession(db, "Bob"))).total).toBe(0);
  });

  it.each(["?flag=8", "?limit=0", "?offset=-1"])("rejects %s", async (query) => {
    const { app, alice } = await threeCards();
    expect((await app.request(`/api/cards${query}`, { headers: authAs(alice) })).status).toBe(400);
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

describe("PATCH and DELETE /api/cards/:id", () => {
  const send = (method: string, body: unknown, headers: Record<string, string>) => ({
    method,
    headers: { ...headers, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  async function oneCard() {
    let clock = new Date("2026-12-14T10:00:00Z");
    const env = await createTestEnvironment({ now: () => clock });
    const alice = await createUserWithSession(env.db);
    const { card } = await (await env.app.request("/api/cards", post(minedWord(), authAs(alice)))).json();
    const advance = (ms: number) => (clock = new Date(clock.getTime() + ms));
    const patch = (body: unknown, user = alice) => env.app.request(`/api/cards/${card.id}`, send("PATCH", body, authAs(user)));
    const remove = (user = alice) => env.app.request(`/api/cards/${card.id}`, send("DELETE", undefined, authAs(user)));
    const stored = async () => (await env.db.select().from(schema.card).where(eq(schema.card.id, card.id)))[0]!;
    return { ...env, alice, card, advance, patch, remove, stored };
  }

  it("edits reading, meaning and sentence", async () => {
    const { patch, stored, advance } = await oneCard();
    const before = await stored();
    advance(60_000);

    const res = await patch({ reading: " ネコ ", gloss: "feline", sentence: "猫がいる" });

    expect(res.status).toBe(200);
    expect((await res.json()).card).toMatchObject({ reading: "ネコ", gloss: "feline", sentence: "猫がいる", flag: 0 });
    expect((await stored()).updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
  });

  it("sets and clears a flag", async () => {
    const { patch } = await oneCard();

    expect((await (await patch({ flag: 4 })).json()).card.flag).toBe(4);
    expect((await (await patch({ flag: 0 })).json()).card.flag).toBe(0);
    expect((await patch({ flag: 8 })).status).toBe(400);
  });

  it("rejects an empty patch", async () => {
    const { patch } = await oneCard();
    expect((await patch({})).status).toBe(400);
  });

  it("does not touch another user's card", async () => {
    const { db, patch, remove, stored } = await oneCard();
    const bob = await createUserWithSession(db, "Bob");

    expect((await patch({ gloss: "dog" }, bob)).status).toBe(404);
    expect((await remove(bob)).status).toBe(404);
    expect(await stored()).toMatchObject({ gloss: "cat", deletedAt: null });
  });

  it("deletes a card out of the due list", async () => {
    const { app, alice, remove } = await oneCard();

    expect((await remove()).status).toBe(204);
    const due = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();
    expect(due.cards).toEqual([]);
    expect((await remove()).status).toBe(404);
  });

  it("revives a deleted card when the word is mined again", async () => {
    const { app, db, alice, card, remove, patch, stored, advance } = await oneCard();
    await patch({ flag: 2 });
    await app.request("/api/reviews", post({ cardId: card.id, rating: 3 }, authAs(alice)));
    await remove();
    advance(86_400_000);

    const res = await app.request("/api/cards", post(minedWord({ gloss: "kitty" }), authAs(alice)));

    expect(res.status).toBe(201);
    expect((await res.json()).card).toMatchObject({ id: card.id, itemId: card.itemId, gloss: "kitty", flag: 0 });
    expect((await stored()).deletedAt).toBeNull();
    const [schedule] = await db.select().from(schema.cardSchedule).where(eq(schema.cardSchedule.cardId, card.id));
    expect(schedule!.due.toISOString()).toBe("2026-12-15T10:00:00.000Z");
    const due = await (await app.request("/api/cards/due", { headers: authAs(alice) })).json();
    expect(due.cards.map((c: { id: string; state: string }) => [c.id, c.state])).toEqual([[card.id, "new"]]);
  });
});
