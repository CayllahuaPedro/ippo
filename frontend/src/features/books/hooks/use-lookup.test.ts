import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LookupResult } from "ippo-extension/core/messages";
import { resolveSelection, type Paragraph, type Token } from "@/features/reader";
import type { JpEngine } from "../model/jp-engine";
import { useLookup } from "./use-lookup";

const entryOf = (id: string, form: string, kana = form) => ({
  id,
  kanji: [form],
  kana: [kana],
  forms: [form, kana],
  common: true,
  senses: [{ pos: ["n"], gloss: [form] }],
});

function engineWith(...forms: string[]) {
  const lookup = vi.fn(
    async ({ surface }: { surface: string }): Promise<LookupResult> => ({
      entries: forms.includes(surface) ? [entryOf(`id-${surface}`, surface)] : [],
      accentPos: null,
      posTags: {},
    }),
  );
  return { lookup, load: async () => ({ lookup }) as unknown as JpEngine };
}

function paragraph(...words: [string, string?][]): Paragraph {
  let start = 0;
  return {
    id: "p0",
    tokens: words.map(([base, entryId], index): Token => {
      const token = {
        id: `t${index}`,
        segments: [{ base }],
        start,
        ...(entryId && { entryId, word: { surface: base, basicForm: base } }),
      };
      start += base.length;
      return token;
    }),
  };
}

const shop = paragraph(["古本", "jmdict:1"], ["屋", "jmdict:2"], ["は"], ["雨", "jmdict:3"], ["。"]);
const at = (from: Paragraph, start: number, end: number) => ({
  ...resolveSelection(from, { paragraph: "p0", start, end }),
  pending: from.pending === true,
});

const surfaceOf = (token: Token) => token.word?.surface;

describe("useLookup", () => {
  it("finds an entry the reader had split into two words", async () => {
    const { load } = engineWith("古本屋");
    const selection = at(shop, 0, 3);
    const { result } = renderHook(() => useLookup(selection, load));

    await waitFor(() => expect(result.current.kind).toBe("word"));
    expect(result.current).toMatchObject({ token: { entryId: "jmdict:id-古本屋", start: 0 }, only: null });
  });

  it("shows a single word as tapping it would, without searching for its text", () => {
    const { load, lookup } = engineWith();
    const selection = at(shop, 0, 2);
    const { result } = renderHook(() => useLookup(selection, load));

    expect(result.current).toMatchObject({ kind: "word", token: shop.tokens[0], only: null });
    expect(lookup).not.toHaveBeenCalled();
  });

  it("lists the words of a phrase with no entry, and comes back from one", async () => {
    const { load } = engineWith();
    const selection = at(shop, 0, 5);
    const { result } = renderHook(() => useLookup(selection, load));

    await waitFor(() => expect(result.current.kind).toBe("words"));
    if (result.current.kind !== "words") throw new Error();
    expect(result.current.words.map(surfaceOf)).toEqual(["古本", "屋", "雨"]);

    act(() => result.current.choose(shop.tokens[3]!));
    expect(result.current).toMatchObject({ kind: "word", token: shop.tokens[3], refined: true });

    act(() => result.current.back());
    expect(result.current.kind).toBe("words");
  });

  it("offers the part that was selected inside a word", async () => {
    const { load } = engineWith("本");
    const selection = at(shop, 1, 2);
    const { result } = renderHook(() => useLookup(selection, load));
    expect(result.current).toMatchObject({ kind: "word", only: "本", refined: false });

    act(() => result.current.lookUpOnly());

    await waitFor(() => expect(result.current.kind).toBe("word"));
    expect(result.current).toMatchObject({ token: { entryId: "jmdict:id-本", start: 1 }, only: null, refined: true });
  });

  it("offers it for a phrase that starts inside a word too", async () => {
    const { load } = engineWith("古本屋");
    const selection = at(shop, 1, 3);
    const { result } = renderHook(() => useLookup(selection, load));
    await waitFor(() => expect(result.current).toMatchObject({ kind: "word", only: "本屋" }));
  });

  it("says when that part has no entry", async () => {
    const { load } = engineWith();
    const selection = at(shop, 1, 2);
    const { result } = renderHook(() => useLookup(selection, load));
    act(() => result.current.lookUpOnly());

    await waitFor(() => expect(result.current).toMatchObject({ kind: "none", text: "本", refined: true }));
  });

  it("has no entry for text without words", async () => {
    const { load } = engineWith();
    const selection = at(shop, 5, 6);
    const { result } = renderHook(() => useLookup(selection, load));
    await waitFor(() => expect(result.current).toMatchObject({ kind: "none", text: "。" }));
  });

  it("waits for the page to be read, then finds the entry", async () => {
    const { load, lookup } = engineWith("古本屋");
    const waiting: Paragraph = { id: "p0", pending: true, plain: true, tokens: [{ id: "t0", segments: [{ base: "古本屋は雨。" }] }] };
    const { result, rerender } = renderHook(({ from }) => useLookup(from, load), {
      initialProps: { from: at(waiting, 0, 3) },
    });
    expect(result.current.kind).toBe("waiting");
    expect(lookup).not.toHaveBeenCalled();

    rerender({ from: at(shop, 0, 3) });
    await waitFor(() => expect(result.current).toMatchObject({ kind: "word", token: { entryId: "jmdict:id-古本屋" } }));
  });

  it("drops the answer for text no longer selected", async () => {
    let answer = (_: LookupResult) => {};
    const lookup = vi.fn(() => new Promise<LookupResult>((resolve) => (answer = resolve)));
    const load = async () => ({ lookup }) as unknown as JpEngine;
    const { result, rerender } = renderHook(({ from }) => useLookup(from, load), {
      initialProps: { from: at(shop, 0, 3) },
    });
    await waitFor(() => expect(lookup).toHaveBeenCalled());

    rerender({ from: at(shop, 3, 5) });
    const late = answer;
    await waitFor(() => expect(lookup).toHaveBeenCalledTimes(2));
    await act(async () => late({ entries: [entryOf("9", "古本屋")], accentPos: null, posTags: {} }));

    expect(result.current.kind).toBe("loading");
  });

  it("says when the dictionary does not open", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const selection = at(shop, 0, 3);
    const load = () => Promise.reject(new Error("offline"));
    const { result } = renderHook(() => useLookup(selection, load));
    await waitFor(() => expect(result.current.kind).toBe("failed"));
  });
});
