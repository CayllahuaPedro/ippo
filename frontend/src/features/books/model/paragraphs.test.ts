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
    });
  });

  it("marks the run as pending while the dictionary may still reach it", () => {
    expect(plainParagraph(3, "猫が鳴いた。", true).pending).toBe(true);
  });
});

describe("analysedParagraph", () => {
  const tokens = [
    token("猫", { ruby: "ねこ", reading: "ねこ", item: { itemId: "jmdict:1467640", ambiguous: false } }),
    token("が"),
    token("鳴いた", { ruby: "ないた", basicForm: "鳴く", reading: "ないた", item: { itemId: "jmdict:1", ambiguous: false } }),
  ];

  it("turns tracked words into lookups with ruby and offsets", () => {
    const paragraph = analysedParagraph(0, tokens, new Set());
    expect(paragraph.id).toBe("p0");
    expect(paragraph.tokens[0]).toEqual({
      id: "t0",
      segments: [{ base: "猫", reading: "ねこ" }],
      entryId: "jmdict:1467640",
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
    expect(analysedParagraph(0, tokens, new Set()).tokens[1]).toEqual({ id: "t1", segments: [{ base: "が" }], start: 1 });
  });

  it("marks words already in the deck as learning", () => {
    const paragraph = analysedParagraph(0, tokens, new Set(["jmdict:1"]));
    expect(paragraph.tokens[0].state).toBeUndefined();
    expect(paragraph.tokens[2].state).toBe("learning");
  });

  it("keeps compound parts for the lookup", () => {
    const compound = token("東京駅", {
      ruby: "とうきょうえき",
      reading: "とうきょうえき",
      parts: [{ surface: "東京", basicForm: "東京", reading: "トウキョウ" }, { surface: "駅", basicForm: "駅", reading: "エキ" }],
      item: { itemId: "jmdict:2", ambiguous: false },
    });
    expect(analysedParagraph(0, [compound], new Set()).tokens[0].word?.parts).toHaveLength(2);
  });
});

describe("paragraphIndexOf", () => {
  it("reads the paragraph index back from a token key", () => {
    expect(paragraphIndexOf("p12-t4")).toBe(12);
    expect(paragraphIndexOf("nonsense")).toBeNull();
  });
});
