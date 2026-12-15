import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient, DeckList } from "../types";
import { useDeckList } from "./use-deck-list";

const list: DeckList = {
  decks: [
    {
      id: "Ab-12_x",
      title: "Cats of Tokyo",
      kind: "youtube",
      counts: { new: 1, learning: 0, due: 2 },
      total: 5,
      nextDueAt: null,
    },
  ],
};

function fakeClient(...answers: (DeckList | "signed-out" | Error)[]) {
  const decks = vi.fn(async () => {
    const next = answers.length > 1 ? answers.shift()! : answers[0]!;
    if (next instanceof Error) throw next;
    return next;
  });
  return { decks, options: vi.fn(), saveOptions: vi.fn() } satisfies DeckClient;
}

describe("useDeckList", () => {
  it("loads the decks", async () => {
    const { result } = renderHook(() => useDeckList(fakeClient(list)));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.decks).toEqual(list.decks);
  });

  it("is signed out when the API has no session", async () => {
    const { result } = renderHook(() => useDeckList(fakeClient("signed-out")));
    await waitFor(() => expect(result.current.status).toBe("signed-out"));
  });

  it("reports a failed load and tries again on request", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const client = fakeClient(new Error("down"), list);
    const { result } = renderHook(() => useDeckList(client));
    await waitFor(() => expect(result.current.status).toBe("failed"));

    act(() => result.current.reload());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(client.decks).toHaveBeenCalledTimes(2);
  });
});
