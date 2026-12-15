import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckOptions, DeckSummary } from "../types";
import { useDeckOverview } from "./use-deck-overview";

const book: DeckSummary = {
  id: "bk1",
  title: "吾輩は猫である",
  kind: "epub",
  counts: { new: 20, learning: 1, due: 3 },
  total: 40,
  nextDueAt: null,
};

const defaults: DeckOptions = { newPerDay: 20, showTimer: false };

function fakeClient(overrides: Partial<DeckClient> = {}) {
  return {
    decks: vi.fn(async () => ({ decks: [book] })),
    options: vi.fn(async () => defaults),
    saveOptions: vi.fn(async (_: string, options: DeckOptions) => options),
    ...overrides,
  } satisfies DeckClient;
}

describe("useDeckOverview", () => {
  it("loads the deck's counts and options", async () => {
    const client = fakeClient();
    const { result } = renderHook(() => useDeckOverview("bk1", client));

    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.deck).toEqual(book);
    expect(result.current.options).toEqual(defaults);
    expect(client.options).toHaveBeenCalledWith("bk1");
  });

  it("is missing when the learner has no such deck", async () => {
    const { result } = renderHook(() =>
      useDeckOverview("nope", fakeClient({ options: vi.fn(async () => "missing" as const) })),
    );
    await waitFor(() => expect(result.current.status).toBe("missing"));
  });

  it("is signed out without a session", async () => {
    const { result } = renderHook(() =>
      useDeckOverview("bk1", fakeClient({ decks: vi.fn(async () => "signed-out" as const) })),
    );
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
  });

  it("fails when the API is down", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = renderHook(() =>
      useDeckOverview("bk1", fakeClient({ decks: vi.fn(async () => Promise.reject(new Error("down"))) })),
    );
    await waitFor(() => expect(result.current.status).toBe("failed"));
  });

  it("saves new options and reloads the counts they change", async () => {
    const limited = { ...book, counts: { new: 5, learning: 1, due: 3 } };
    const client = fakeClient({
      decks: vi.fn().mockResolvedValueOnce({ decks: [book] }).mockResolvedValue({ decks: [limited] }),
    });
    const { result } = renderHook(() => useDeckOverview("bk1", client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    let saved = false;
    await act(async () => {
      saved = await result.current.save({ newPerDay: 5, showTimer: true });
    });

    expect(saved).toBe(true);
    expect(client.saveOptions).toHaveBeenCalledWith("bk1", { newPerDay: 5, showTimer: true });
    expect(result.current.options).toEqual({ newPerDay: 5, showTimer: true });
    expect(result.current.deck?.counts.new).toBe(5);
  });

  it("keeps the old options when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = fakeClient({ saveOptions: vi.fn(async () => Promise.reject(new Error("down"))) });
    const { result } = renderHook(() => useDeckOverview("bk1", client));
    await waitFor(() => expect(result.current.status).toBe("ready"));

    let saved = true;
    await act(async () => {
      saved = await result.current.save({ newPerDay: 5, showTimer: true });
    });

    expect(saved).toBe(false);
    expect(result.current.options).toEqual(defaults);
  });
});
