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

describe("useWordEntry mining a word", () => {
  const pick: TokenPick = {
    key: "p0-t0",
    token: {
      id: "t0",
      segments: [{ base: "猫", reading: "ねこ" }],
      entryId: "jmdict:1467640",
      start: 0,
      word: { surface: "猫", basicForm: "猫", reading: "ネコ" },
    },
    rect: new DOMRect(),
  };
  const entry = { id: "1467640", kanji: ["猫"], kana: ["ねこ"], forms: ["猫"], common: true, senses: [{ pos: ["n"], gloss: ["cat"] }] };

  async function mineWith(analyze: JpEngine["analyze"], keptTranslation?: (sentence: string) => Promise<string | null>) {
    const client = { status: vi.fn(async () => "idle"), mine: vi.fn(async () => "mined"), deck: vi.fn() };
    const engine: JpEngine = { analyze, lookup: async () => ({ entries: [entry], accentPos: 1, posTags: {} }) };
    const load = async () => engine;
    const { result } = renderHook(() =>
      useWordEntry(pick, { ...context, paragraphs: ["猫だ。"], keptTranslation }, client as unknown as CardClient, load),
    );
    await waitFor(() => expect(result.current.mineState).toBe("idle"));
    await act(() => result.current.mine());
    expect(result.current.mineState).toBe("mined");
    return client.mine.mock.calls[0] as unknown[];
  }

  it("sends the pitch and the sentence's furigana along", async () => {
    const token = (surface: string, ruby: string | null) => ({ surface, ruby, pattern: "unknown" as const, basicForm: surface });
    const [request] = await mineWith(async () => [token("猫", "ねこ"), token("だ", null), token("。", null)]);
    expect(request).toMatchObject({
      sentence: "猫だ。",
      pitchAccent: 1,
      sentenceRuby: [{ base: "猫", reading: "ねこ" }, { base: "だ。" }],
    });
  });

  it("gives the card the translation already kept for its sentence", async () => {
    const keptTranslation = vi.fn(async (sentence: string) => (sentence === "猫だ。" ? "Es un gato." : null));
    const [request] = await mineWith(async () => [], keptTranslation);
    expect(request).toMatchObject({ sentence: "猫だ。", translation: "Es un gato." });
  });

  it("leaves the translation empty when none was kept", async () => {
    const [request] = await mineWith(async () => [], async () => null);
    expect(request).toMatchObject({ translation: "" });
  });

  it("still mines when the sentence can't be analysed", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const [request] = await mineWith(async () => {
      throw new Error("no tokenizer");
    });
    expect(request).toMatchObject({ sentence: "猫だ。", sentenceRuby: null });
  });
});
