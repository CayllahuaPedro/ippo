import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { TokenPick } from "@/features/reader";
import type { CardClient } from "../model/card-client";
import type { JpEngine } from "../model/jp-engine";
import { useWordEntry } from "./use-word-entry";

const namePick: TokenPick = {
  key: "p0-t0",
  token: {
    id: "t0",
    segments: [{ base: "乃木", reading: "のぎ" }],
    name: true,
    word: { surface: "乃木", basicForm: "乃木", reading: "ノギ" },
  },
  rect: new DOMRect(),
};

const context = {
  book: { id: "b", title: "Book" },
  chapter: 0,
  paragraphs: ["乃木は"],
  deck: new Set<string>(),
  known: new Set<string>(),
  onMined: () => {},
};

describe("useWordEntry for a proper name", () => {
  it("shows the name card without checking or saving a card", async () => {
    const client = { status: vi.fn(), mine: vi.fn(), deck: vi.fn() } as unknown as CardClient;
    const engine: JpEngine = {
      analyze: vi.fn(),
      lookup: async () => ({
        entries: [],
        accentPos: null,
        posTags: {},
        names: [{ id: "1", kanji: ["乃木"], kana: ["のぎ"], forms: ["乃木"], types: ["surname"], gloss: ["Nogi"] }],
      }),
    };
    const load = async () => engine;
    const { result } = renderHook(() => useWordEntry(namePick, context, client, load));

    await waitFor(() => expect(result.current.lookup).toBe("ready"));
    expect(result.current.entry).toMatchObject({ lemma: "乃木", kana: "のぎ", state: "known", name: { kinds: ["surname"] } });

    await act(() => result.current.mine());
    expect(client.status).not.toHaveBeenCalled();
    expect(client.mine).not.toHaveBeenCalled();
  });
});
