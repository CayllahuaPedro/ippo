import { describe, expect, it, vi } from "vitest";
import { createReviewClient } from "./review-client";

const card = {
  id: "c1",
  itemId: "jmdict:1467640",
  word: "猫",
  reading: "ねこ",
  gloss: "cat",
  sentence: "猫が好きです",
  source: { kind: "youtube", title: "Cats", url: "https://www.youtube.com/watch?v=abc", position: "83" },
  createdAt: "2026-12-14T09:00:00.000Z",
  due: "2026-12-14T10:00:00.000Z",
  state: "new",
  pitchAccent: null,
  sentenceRuby: null,
  translation: "",
  notes: "",
  flag: 0,
  intervals: { "1": "2026-12-14T10:01:00.000Z", "2": "2026-12-14T10:06:00.000Z", "3": "2026-12-14T10:10:00.000Z", "4": "2026-12-22T10:00:00.000Z" },
};

const requestOf = (input: RequestInfo | URL, init?: RequestInit) => new Request(input, init);
const lima = () => "America/Lima";

describe("createReviewClient", () => {
  it("loads due cards with the session cookie", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/cards/due?tz=America%2FLima");
      expect(init?.credentials).toBe("include");
      return Response.json({ cards: [card], nextDueAt: null });
    });
    const due = await createReviewClient("http://api.test", fetch, lima).due();
    expect(due).toEqual({ cards: [card], nextDueAt: null });
  });

  it("keeps each card's queue state and the due time every grade would give", async () => {
    const fetch = vi.fn(async () => Response.json({ cards: [card], nextDueAt: null }));
    const due = await createReviewClient("http://api.test", fetch).due();
    if (due === "signed-out" || due === "missing") throw new Error("expected cards");
    expect(due.cards[0]?.state).toBe("new");
    expect(due.cards[0]?.intervals["3"]).toBe("2026-12-14T10:10:00.000Z");
  });

  it("reports a missing session as signed out", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 }));
    expect(await createReviewClient("http://api.test", fetch).due()).toBe("signed-out");
  });

  it("throws when the server fails", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 500 }));
    await expect(createReviewClient("http://api.test", fetch).due()).rejects.toThrow();
    await expect(createReviewClient("http://api.test", fetch).review("c1", 3)).rejects.toThrow();
  });

  it("loads the due cards of one deck", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(requestOf(input, init).url).toBe("http://api.test/api/cards/due?tz=America%2FLima&deck=Ab-12_x");
      return Response.json({ cards: [card], nextDueAt: null, deck: { id: "Ab-12_x", title: "Cats", kind: "youtube" } });
    });
    const due = await createReviewClient("http://api.test", fetch, lima).due("Ab-12_x");
    if (due === "signed-out" || due === "missing") throw new Error("expected cards");
    expect(due.deck?.title).toBe("Cats");
  });

  it("reports a deck the learner does not have as missing", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "deck not found" }, { status: 404 }));
    expect(await createReviewClient("http://api.test", fetch).due("nope")).toBe("missing");
  });

  it("posts a rating for a card", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/reviews");
      expect(req.method).toBe("POST");
      expect(await req.json()).toEqual({ cardId: "c1", rating: 3 });
      return Response.json({ reviewId: "r1", schedule: {} }, { status: 201 });
    });
    expect(await createReviewClient("http://api.test", fetch).review("c1", 3)).toEqual({ reviewId: "r1" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("undoes a review by its id", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/reviews/r1/undo");
      expect(req.method).toBe("POST");
      return Response.json({ schedule: { due: "2026-12-14T10:00:00.000Z", state: "new" } });
    });
    expect(await createReviewClient("http://api.test", fetch).undo("r1")).toBe("ok");
  });

  it("reports a review the server can no longer undo", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "not undoable" }, { status: 409 }));
    expect(await createReviewClient("http://api.test", fetch).undo("r1")).toBe("not-undoable");
  });

  it("patches a card with only the changed fields", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/cards/c1");
      expect(req.method).toBe("PATCH");
      expect(await req.json()).toEqual({ gloss: "feline", flag: 3 });
      return Response.json({ card });
    });
    await createReviewClient("http://api.test", fetch).edit("c1", { gloss: "feline", flag: 3 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("deletes a card", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/cards/c1");
      expect(req.method).toBe("DELETE");
      return new Response(null, { status: 204 });
    });
    await createReviewClient("http://api.test", fetch).remove("c1");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("throws when an undo, edit or delete fails", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 500 }));
    const client = createReviewClient("http://api.test", fetch);
    await expect(client.undo("r1")).rejects.toThrow();
    await expect(client.edit("c1", { gloss: "x" })).rejects.toThrow();
    await expect(client.remove("c1")).rejects.toThrow();
  });
});
