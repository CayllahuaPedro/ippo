import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { BrowseClient, BrowsedCard, CardPage } from "../types";
import { useCardBrowser } from "./use-card-browser";

const card = (id: string, word = id): BrowsedCard => ({
  id,
  word,
  reading: "",
  gloss: "",
  sentence: "",
  source: { kind: "web", title: "Page", url: "https://a.test", position: null },
  due: "2026-12-14T10:00:00.000Z",
  state: "new",
  pitchAccent: null,
  sentenceRuby: null,
  translation: "",
  notes: "",
  flag: 0,
  deckId: "d1",
});

function fakeClient(cards: BrowseClient["cards"]) {
  return { cards: vi.fn(cards), edit: vi.fn(async () => {}), remove: vi.fn(async () => {}) } satisfies BrowseClient;
}

describe("useCardBrowser", () => {
  it("lists the cards and adds the next page after them", async () => {
    const client = fakeClient(async (_, offset) =>
      offset === 0 ? { cards: [card("a"), card("b")], total: 3 } : { cards: [card("b"), card("c")], total: 3 },
    );
    const { result } = renderHook(() => useCardBrowser(client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(() => result.current.loadMore());

    expect(client.cards.mock.calls[1]![1]).toBe(2);
    expect(result.current.cards.map((c) => c.id)).toEqual(["a", "b", "c"]);
  });

  it("searches once the learner stops typing", async () => {
    const client = fakeClient(async () => ({ cards: [], total: 0 }));
    const { result } = renderHook(() => useCardBrowser(client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    for (const text of ["n", "ne", "nek"]) act(() => result.current.setFilter({ text, deck: null, flag: null }));

    await waitFor(() => expect(client.cards).toHaveBeenCalledTimes(2));
    expect(client.cards.mock.calls[1]![0].text).toBe("nek");
  });

  it("ignores a slow answer to an earlier filter", async () => {
    let answerFirst!: (page: CardPage) => void;
    const client = fakeClient(async (filter) =>
      filter.deck
        ? { cards: [card("new")], total: 1 }
        : new Promise<CardPage>((resolve) => {
            answerFirst = resolve;
          }),
    );
    const { result } = renderHook(() => useCardBrowser(client));
    act(() => result.current.setFilter({ text: "", deck: "d1", flag: null }));
    await waitFor(() => expect(result.current.cards.map((c) => c.id)).toEqual(["new"]));

    await act(async () => answerFirst({ cards: [card("old")], total: 1 }));

    expect(result.current.cards.map((c) => c.id)).toEqual(["new"]);
  });

  it("shows an edit and a delete without loading again", async () => {
    const client = fakeClient(async () => ({ cards: [card("a"), card("b")], total: 2 }));
    const { result } = renderHook(() => useCardBrowser(client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(() => result.current.edit("a", { flag: 2 }));
    await act(() => result.current.remove("b"));

    expect(result.current.cards).toMatchObject([{ id: "a", flag: 2 }]);
    expect(result.current.total).toBe(1);
    expect(client.cards).toHaveBeenCalledTimes(1);
  });

  it("keeps the listed cards when the next page fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = fakeClient(async (_, offset) => {
      if (offset > 0) throw new Error("down");
      return { cards: [card("a")], total: 2 };
    });
    const { result } = renderHook(() => useCardBrowser(client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    await act(() => result.current.loadMore());

    expect(result.current).toMatchObject({ status: "ready", moreFailed: true, loadingMore: false });
    expect(result.current.cards).toHaveLength(1);
  });
});
