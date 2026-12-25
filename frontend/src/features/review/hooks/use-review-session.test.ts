import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DueCards, ReviewCard, ReviewClient } from "../types";
import { useReviewSession } from "./use-review-session";

const card = (id: string, word = id, state: ReviewCard["state"] = "new"): ReviewCard => ({
  id,
  word,
  reading: "よみ",
  gloss: "gloss",
  sentence: `${word}です`,
  source: { kind: "web", title: "Page", url: "https://page.test", position: null },
  due: "2026-12-14T10:00:00.000Z",
  state,
  pitchAccent: null,
  sentenceRuby: null,
  translation: "",
  notes: "",
  flag: 0,
  intervals: {
    "1": "2026-12-14T10:01:00.000Z",
    "2": "2026-12-14T10:06:00.000Z",
    "3": "2026-12-14T10:10:00.000Z",
    "4": "2026-12-18T10:00:00.000Z",
  },
});

function fakeClient(...answers: (DueCards | "signed-out" | "missing" | Error)[]) {
  const due = vi.fn(async () => {
    const next = answers.length > 1 ? answers.shift()! : answers[0]!;
    if (next instanceof Error) throw next;
    return next;
  });
  let reviews = 0;
  return {
    due,
    review: vi.fn(async (cardId: string) => ({ reviewId: `r${++reviews}-${cardId}` })),
    undo: vi.fn(async (): Promise<"ok" | "not-undoable"> => "ok"),
    edit: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  } satisfies ReviewClient;
}

const deck = (...cards: ReviewCard[]): DueCards => ({ cards, nextDueAt: null });

describe("useReviewSession", () => {
  it("loads the due cards and shows the first one hidden", async () => {
    const { result } = renderHook(() => useReviewSession(fakeClient(deck(card("a"), card("b")))));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("reviewing"));
    expect(result.current.current?.id).toBe("a");
    expect(result.current.revealed).toBe(false);
    expect(result.current.remaining).toBe(2);
  });

  it("is signed out when the API has no session", async () => {
    const { result } = renderHook(() => useReviewSession(fakeClient("signed-out")));
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
  });

  it("reports a failed load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() => useReviewSession(fakeClient(new Error("down"))));
    await waitFor(() => expect(result.current.status).toBe("failed"));
  });

  it("rates only a revealed card, then moves to the next", async () => {
    const client = fakeClient(deck(card("a"), card("b")));
    const { result } = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(result.current.status).toBe("reviewing"));

    await act(() => result.current.rate(3));
    expect(client.review).not.toHaveBeenCalled();

    act(() => result.current.reveal());
    await act(() => result.current.rate(3));

    expect(client.review).toHaveBeenCalledWith("a", 3);
    expect(result.current.current?.id).toBe("b");
    expect(result.current.revealed).toBe(false);
    expect(result.current.reviewed).toBe(1);
  });

  it("asks for more cards when the queue runs out, and finishes when none are due", async () => {
    const later = { cards: [], nextDueAt: "2099-01-01T00:00:00.000Z" };
    const client = fakeClient(deck(card("a")), deck(card("c")), later);
    const { result } = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(result.current.status).toBe("reviewing"));

    act(() => result.current.reveal());
    await act(() => result.current.rate(1));
    expect(result.current.current?.id).toBe("c");

    act(() => result.current.reveal());
    await act(() => result.current.rate(3));
    expect(result.current.status).toBe("done");
    expect(result.current.nextDueAt).toBe(later.nextDueAt);
    expect(result.current.reviewed).toBe(2);
  });

  it("counts the queues and the progress as cards leave the queue", async () => {
    const client = fakeClient(deck(card("a", "a", "review"), card("b", "b", "new"), card("c", "c", "relearning")));
    const { result } = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(result.current.status).toBe("reviewing"));
    expect(result.current.counts).toEqual({ new: 1, learning: 1, due: 1 });
    expect(result.current.queue).toBe("due");
    expect(result.current.progress).toBe(0);

    act(() => result.current.reveal());
    await act(() => result.current.rate(3));

    expect(result.current.counts).toEqual({ new: 1, learning: 1, due: 0 });
    expect(result.current.queue).toBe("new");
    expect(result.current.progress).toBeCloseTo(1 / 3);
  });

  it("keeps the card when the rating could not be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = fakeClient(deck(card("a"), card("b")));
    client.review.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(result.current.status).toBe("reviewing"));

    act(() => result.current.reveal());
    await act(() => result.current.rate(3));

    expect(result.current.current?.id).toBe("a");
    expect(result.current.saveFailed).toBe(true);
  });
});

describe("useReviewSession waiting for a card due soon", () => {
  const inMs = (ms: number) => new Date(Date.now() + ms).toISOString();

  it("brings a card back by itself when it is due within the session", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const client = fakeClient(deck(card("a")), { cards: [], nextDueAt: inMs(60_000) }, deck(card("a")));
      const { result } = renderHook(() => useReviewSession(client));
      await waitFor(() => expect(result.current.status).toBe("reviewing"));

      act(() => result.current.reveal());
      await act(() => result.current.rate(1));
      expect(result.current.status).toBe("waiting");

      await act(() => vi.advanceTimersByTimeAsync(61_000));
      await waitFor(() => expect(result.current.status).toBe("reviewing"));
      expect(result.current.current?.id).toBe("a");
    } finally {
      vi.useRealTimers();
    }
  });

  it("finishes when the next card is due after the session", async () => {
    const client = fakeClient(deck(card("a")), { cards: [], nextDueAt: inMs(24 * 3_600_000) });
    const { result } = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(result.current.status).toBe("reviewing"));

    act(() => result.current.reveal());
    await act(() => result.current.rate(3));
    expect(result.current.status).toBe("done");
    expect(client.due).toHaveBeenCalledTimes(2);
  });
});

describe("useReviewSession for one deck", () => {
  it("studies only the chosen deck and names it", async () => {
    const cats = { id: "Ab-12_x", title: "Cats of Tokyo", kind: "youtube" as const };
    const client = fakeClient({ cards: [card("a")], nextDueAt: null, deck: cats });
    const { result } = renderHook(() => useReviewSession(client, "Ab-12_x"));

    await waitFor(() => expect(result.current.status).toBe("reviewing"));
    expect(client.due).toHaveBeenCalledWith("Ab-12_x");
    expect(result.current.deck).toEqual(cats);
  });

  it("reports a deck the learner does not have", async () => {
    const { result } = renderHook(() => useReviewSession(fakeClient("missing"), "nope"));
    await waitFor(() => expect(result.current.status).toBe("missing"));
  });
});

describe("useReviewSession undo, edit and delete", () => {
  async function reviewing(client: ReturnType<typeof fakeClient>) {
    const hook = renderHook(() => useReviewSession(client));
    await waitFor(() => expect(hook.result.current.status).toBe("reviewing"));
    return hook.result;
  }
  const rateCurrent = async (result: Awaited<ReturnType<typeof reviewing>>) => {
    act(() => result.current.reveal());
    await act(() => result.current.rate(3));
  };

  it("undo puts the last rated card back at the front, unrevealed", async () => {
    const client = fakeClient(deck(card("a"), card("b")));
    const result = await reviewing(client);
    expect(result.current.canUndo).toBe(false);

    await rateCurrent(result);
    expect(result.current.canUndo).toBe(true);
    await act(() => result.current.undo());

    expect(client.undo).toHaveBeenCalledWith("r1-a");
    expect(result.current.current?.id).toBe("a");
    expect(result.current.revealed).toBe(false);
    expect(result.current.reviewed).toBe(0);
    expect(result.current.remaining).toBe(2);
  });

  it("undo walks back through several ratings", async () => {
    const client = fakeClient(deck(card("a"), card("b"), card("c")));
    const result = await reviewing(client);
    await rateCurrent(result);
    await rateCurrent(result);

    await act(() => result.current.undo());
    expect(result.current.current?.id).toBe("b");
    await act(() => result.current.undo());

    expect(client.undo).toHaveBeenNthCalledWith(1, "r2-b");
    expect(client.undo).toHaveBeenNthCalledWith(2, "r1-a");
    expect(result.current.current?.id).toBe("a");
    expect(result.current.canUndo).toBe(false);
    expect(result.current.remaining).toBe(3);
  });

  it("undo brings a finished session back to reviewing without duplicating the card", async () => {
    const client = fakeClient(deck(card("a")), deck(card("a")), { cards: [], nextDueAt: null });
    const result = await reviewing(client);
    await rateCurrent(result);
    await rateCurrent(result);
    expect(result.current.status).toBe("done");

    await act(() => result.current.undo());

    expect(result.current.status).toBe("reviewing");
    expect(result.current.current?.id).toBe("a");
    expect(result.current.remaining).toBe(1);
  });

  it("a not-undoable answer drops the stack and keeps the card", async () => {
    const client = fakeClient(deck(card("a"), card("b")));
    client.undo.mockResolvedValueOnce("not-undoable");
    const result = await reviewing(client);
    await rateCurrent(result);

    await act(() => result.current.undo());

    expect(result.current.canUndo).toBe(false);
    expect(result.current.current?.id).toBe("b");
    expect(result.current.reviewed).toBe(1);
  });

  it("edit updates the current card", async () => {
    const client = fakeClient(deck(card("a"), card("b")));
    const result = await reviewing(client);

    await act(() => result.current.edit({ gloss: "new meaning", flag: 2 }));

    expect(client.edit).toHaveBeenCalledWith("a", { gloss: "new meaning", flag: 2 });
    expect(result.current.current).toMatchObject({ id: "a", gloss: "new meaning", flag: 2 });
  });

  it("remove skips the card without counting it", async () => {
    const client = fakeClient(deck(card("a"), card("b")));
    const result = await reviewing(client);

    await act(() => result.current.remove());

    expect(client.remove).toHaveBeenCalledWith("a");
    expect(result.current.current?.id).toBe("b");
    expect(result.current.reviewed).toBe(0);
    expect(result.current.remaining).toBe(1);
  });

  it("deleting a card keeps the undo of earlier ratings", async () => {
    const client = fakeClient(deck(card("a"), card("b"), card("c")));
    const result = await reviewing(client);
    await rateCurrent(result);
    await act(() => result.current.remove());

    expect(result.current.canUndo).toBe(true);
    await act(() => result.current.undo());
    expect(result.current.current?.id).toBe("a");
    expect(result.current.remaining).toBe(2);
  });
});
