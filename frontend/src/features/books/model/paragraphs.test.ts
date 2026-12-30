import type { RenderToken } from "ippo-extension/core/annotate";
import { describe, expect, it } from "vitest";
import { analysedParagraph, paragraphIndexOf, plainParagraph } from "./paragraphs";

const token = (surface: string, extra: Partial<RenderToken> = {}): RenderToken => ({
  surface,
  ruby: null,
  pattern: "unknown",
  basicForm: surface,
  ...extra,
});

describe("plainParagraph", () => {
  it("shows text as a single run until it has been analysed", () => {
    expect(plainParagraph(3, "猫が鳴いた。")).toEqual({
      id: "p3",
      tokens: [{ id: "t0", segments: [{ base: "猫が鳴いた。" }], start: 0 }],
      plain: true,
    });
  });

  it("marks the run as pending while the dictionary may still reach it", () => {
    expect(plainParagraph(3, "猫が鳴いた。", true).pending).toBe(true);
  });
});

const words = ({ known = [], deck = [] }: { known?: string[]; deck?: string[] } = {}) => ({
  known: new Set(known),
  deck: new Set(deck),
});

describe("analysedParagraph", () => {
  const tokens = [
    token("猫", { ruby: "ねこ", reading: "ねこ", item: { itemId: "jmdict:1467640", ambiguous: false } }),
    token("が"),
    token("鳴いた", { ruby: "ないた", basicForm: "鳴く", reading: "ないた", item: { itemId: "jmdict:1", ambiguous: false } }),
  ];

  it("turns tracked words into lookups with ruby and offsets", () => {
    const paragraph = analysedParagraph(0, tokens, words());
    expect(paragraph.id).toBe("p0");
    expect(paragraph.tokens[0]).toEqual({
      id: "t0",
      segments: [{ base: "猫", reading: "ねこ" }],
      entryId: "jmdict:1467640",
      state: "unknown",
      word: { surface: "猫", basicForm: "猫", reading: "ネコ" },
      start: 0,
    });
    expect(paragraph.tokens[2]).toMatchObject({
      segments: [{ base: "鳴", reading: "な" }, { base: "いた" }],
      word: { surface: "鳴いた", basicForm: "鳴く", reading: "ナイタ" },
      start: 2,
    });
  });

  it("leaves untracked tokens as plain text", () => {
    expect(analysedParagraph(0, tokens, words()).tokens[1]).toEqual({ id: "t1", segments: [{ base: "が" }], start: 1 });
  });

  it("marks words already in the deck as learning and the rest as unknown", () => {
    const paragraph = analysedParagraph(0, tokens, words({ deck: ["jmdict:1"] }));
    expect(paragraph.tokens[0].state).toBe("unknown");
    expect(paragraph.tokens[2].state).toBe("learning");
  });

  it("marks words the learner knows as known", () => {
    const paragraph = analysedParagraph(0, tokens, words({ known: ["jmdict:1467640"] }));
    expect(paragraph.tokens[0].state).toBe("known");
    expect(paragraph.tokens[1].state).toBeUndefined();
  });

  it("carries the item ids of an expression's parts without changing its own state", () => {
    const expression = token("雨が降っ", {
      basicForm: "雨が降る",
      item: { itemId: "jmdict:2851949", ambiguous: false },
      partItems: [
        { itemId: "jmdict:1171900", ambiguous: false },
        { itemId: "jmdict:1184450", ambiguous: false },
      ],
    });
    const paragraph = analysedParagraph(0, [expression, tokens[0]], words({ known: ["jmdict:1184450"] }));
    expect(paragraph.tokens[0]).toMatchObject({
      entryId: "jmdict:2851949",
      partEntryIds: ["jmdict:1171900", "jmdict:1184450"],
      state: "unknown",
    });
    expect(paragraph.tokens[1].partEntryIds).toBeUndefined();
  });

  it("keeps compound parts for the lookup", () => {
    const compound = token("東京駅", {
      ruby: "とうきょうえき",
      reading: "とうきょうえき",
      parts: [{ surface: "東京", basicForm: "東京", reading: "トウキョウ" }, { surface: "駅", basicForm: "駅", reading: "エキ" }],
      item: { itemId: "jmdict:2", ambiguous: false },
    });
    expect(analysedParagraph(0, [compound], words()).tokens[0].word?.parts).toHaveLength(2);
  });
});

describe("analysedParagraph with proper names", () => {
  it("gives a name ruby and a lookup but no item, state or unknown mark", () => {
    const [name] = analysedParagraph(0, [token("乃木", { ruby: "のぎ", reading: "のぎ", name: true })], words()).tokens;
    expect(name).toEqual({
      id: "t0",
      segments: [{ base: "乃木", reading: "のぎ" }],
      name: true,
      word: { surface: "乃木", basicForm: "乃木", reading: "ノギ" },
      start: 0,
    });
  });
});

describe("paragraphIndexOf", () => {
  it("reads the paragraph index back from a token key", () => {
    expect(paragraphIndexOf("p12-t4")).toBe(12);
    expect(paragraphIndexOf("nonsense")).toBeNull();
  });
});
