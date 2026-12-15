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
  intervals: { "1": "2026-12-14T10:01:00.000Z", "2": "2026-12-14T10:06:00.000Z", "3": "2026-12-14T10:10:00.000Z", "4": "2026-12-22T10:00:00.000Z" },
};

const requestOf = (input: RequestInfo | URL, init?: RequestInit) => new Request(input, init);

describe("createReviewClient", () => {
  it("loads due cards with the session cookie", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/cards/due");
      expect(init?.credentials).toBe("include");
      return Response.json({ cards: [card], nextDueAt: null });
    });
    const due = await createReviewClient("http://api.test", fetch).due();
    expect(due).toEqual({ cards: [card], nextDueAt: null });
  });

  it("keeps each card's queue state and the due time every grade would give", async () => {
    const fetch = vi.fn(async () => Response.json({ cards: [card], nextDueAt: null }));
    const due = await createReviewClient("http://api.test", fetch).due();
    if (due === "signed-out") throw new Error("expected cards");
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

  it("posts a rating for a card", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/reviews");
      expect(req.method).toBe("POST");
      expect(await req.json()).toEqual({ cardId: "c1", rating: 3 });
      return Response.json({ schedule: {} }, { status: 201 });
    });
    await createReviewClient("http://api.test", fetch).review("c1", 3);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
