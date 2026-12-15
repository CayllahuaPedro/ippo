import { describe, expect, it } from "bun:test";
import { authAs, createTestEnvironment, createUserWithSession, minedWord } from "./support";

const post = (body: unknown, headers: Record<string, string>) => ({
  method: "POST",
  headers: { ...headers, "content-type": "application/json" },
  body: JSON.stringify(body),
});

const HOUR = 3_600_000;

const video = (itemId: string, word: string, position = "10") =>
  minedWord({
    itemId,
    word,
    source: {
      kind: "youtube",
      title: "Cats of Tokyo",
      url: `https://www.youtube.com/watch?v=abc&t=${position}s`,
      position,
    },
  });

const book = (itemId: string, word: string) =>
  minedWord({
    itemId,
    word,
    source: { kind: "epub", title: "吾輩は猫である", url: "https://ippo.app/reader/book-1", position: "ch1" },
  });

type Deck = {
  id: string;
  title: string;
  kind: string;
  counts: { new: number; learning: number; due: number };
  total: number;
  nextDueAt: string | null;
};

async function setup() {
  const clock = { at: new Date("2026-12-14T10:00:00Z") };
  const env = await createTestEnvironment({ now: () => clock.at });
  const alice = await createUserWithSession(env.db, "Alice");
  const mine = async (body: unknown) => {
    const res = await env.app.request("/cards", post(body, authAs(alice)));
    return (await res.json()).card as { id: string };
  };
  const rate = async (cardId: string, rating: number) => {
    const res = await env.app.request("/reviews", post({ cardId, rating }, authAs(alice)));
    return (await res.json()).schedule as { due: string };
  };
  const decks = async (user = alice) =>
    (await (await env.app.request("/decks", { headers: authAs(user) })).json()).decks as Deck[];
  const tick = (ms: number) => {
    clock.at = new Date(clock.at.getTime() + ms);
  };
  return { ...env, clock, alice, mine, rate, decks, tick };
}

describe("GET /decks", () => {
  it("rejects a request without a session", async () => {
    const { app } = await createTestEnvironment();
    expect((await app.request("/decks")).status).toBe(401);
  });

  it("makes one deck per source, whatever the moment in the video", async () => {
    const { mine, decks, tick } = await setup();
    await mine(video("jmdict:1", "猫", "10"));
    tick(1000);
    await mine(video("jmdict:2", "犬", "95"));
    tick(1000);
    await mine(book("jmdict:3", "吾輩"));

    const list = await decks();

    expect(list.map(({ title, kind, total }) => ({ title, kind, total }))).toEqual([
      { title: "吾輩は猫である", kind: "epub", total: 1 },
      { title: "Cats of Tokyo", kind: "youtube", total: 2 },
    ]);
    expect(list[1]!.counts).toEqual({ new: 2, learning: 0, due: 0 });
    expect(list[0]!.id).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("counts only what is due now, by queue, and tells when the next card is due", async () => {
    const { mine, rate, decks, tick } = await setup();
    const forgotten = await mine(video("jmdict:1", "猫"));
    const known = await mine(video("jmdict:2", "犬"));
    await mine(video("jmdict:3", "鳥"));

    const again = await rate(forgotten.id, 1);
    const easy = await rate(known.id, 4);

    const [now] = await decks();
    expect(now!.counts).toEqual({ new: 1, learning: 0, due: 0 });
    expect(now!.total).toBe(3);
    expect(now!.nextDueAt).toBe(again.due);

    tick(Date.parse(easy.due) - Date.parse("2026-12-14T10:00:00Z") + HOUR);
    const [later] = await decks();
    expect(later!.counts).toEqual({ new: 1, learning: 1, due: 1 });
  });

  it("lists decks with cards due first, then the most recently mined", async () => {
    const { mine, rate, decks, tick } = await setup();
    const studied = await mine(book("jmdict:1", "吾輩"));
    await rate(studied.id, 4);
    tick(1000);
    await mine(video("jmdict:2", "猫"));
    tick(1000);
    const done = await mine(
      minedWord({
        itemId: "jmdict:3",
        source: { kind: "web", title: "", url: "https://news.example.jp/a/1?ref=top", position: null },
      }),
    );
    await rate(done.id, 4);

    expect((await decks()).map((d) => d.title)).toEqual([
      "Cats of Tokyo",
      "news.example.jp/a/1",
      "吾輩は猫である",
    ]);
  });

  it("never shows another user's decks", async () => {
    const { db, mine, decks } = await setup();
    await mine(video("jmdict:1", "猫"));
    const bob = await createUserWithSession(db, "Bob");

    expect(await decks(bob)).toEqual([]);
  });
});

describe("GET /cards/due?deck", () => {
  it("studies only the chosen deck and names it", async () => {
    const { app, alice, mine, decks } = await setup();
    await mine(video("jmdict:1", "猫"));
    await mine(book("jmdict:2", "吾輩"));
    const bookDeck = (await decks()).find((d) => d.kind === "epub")!;

    const res = await app.request(`/cards/due?deck=${bookDeck.id}`, { headers: authAs(alice) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.cards.map((c: { word: string }) => c.word)).toEqual(["吾輩"]);
    expect(body.deck).toEqual({ id: bookDeck.id, title: "吾輩は猫である", kind: "epub" });
  });

  it("tells when the chosen deck's next card is due, not another deck's", async () => {
    const { app, alice, mine, rate, decks } = await setup();
    const cat = await mine(video("jmdict:1", "猫"));
    const word = await mine(book("jmdict:2", "吾輩"));
    await rate(cat.id, 1);
    const later = await rate(word.id, 4);
    const bookDeck = (await decks()).find((d) => d.kind === "epub")!;

    const body = await (await app.request(`/cards/due?deck=${bookDeck.id}`, { headers: authAs(alice) })).json();

    expect(body.cards).toEqual([]);
    expect(body.nextDueAt).toBe(later.due);
  });

  it("answers 404 for a deck the user does not have", async () => {
    const { app, db, mine, decks } = await setup();
    await mine(video("jmdict:1", "猫"));
    const [deck] = await decks();
    const bob = await createUserWithSession(db, "Bob");

    expect((await app.request(`/cards/due?deck=${deck!.id}`, { headers: authAs(bob) })).status).toBe(404);
    expect((await app.request("/cards/due?deck=nope", { headers: authAs(bob) })).status).toBe(404);
  });

  it("keeps studying every deck without a deck", async () => {
    const { app, alice, mine } = await setup();
    await mine(video("jmdict:1", "猫"));
    await mine(book("jmdict:2", "吾輩"));

    const body = await (await app.request("/cards/due", { headers: authAs(alice) })).json();

    expect(body.cards).toHaveLength(2);
    expect(body.deck).toBeNull();
  });
});
