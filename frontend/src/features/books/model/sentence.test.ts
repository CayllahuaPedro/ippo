import { describe, expect, it } from "vitest";
import type { TokenPick } from "@/features/reader";
import { sentenceAt, sentenceOfPick } from "./sentence";

describe("sentenceAt", () => {
  const text = "朝が来た。猫が鳴いた！「どこへ行くの？」と聞いた。";

  it("returns the sentence around a word", () => {
    expect(sentenceAt(text, text.indexOf("猫"), 1)).toBe("猫が鳴いた！");
  });

  it("keeps a closing quote with its sentence", () => {
    expect(sentenceAt(text, text.indexOf("行く"), 2)).toBe("「どこへ行くの？」と聞いた。");
  });

  it("handles words at the edges", () => {
    expect(sentenceAt(text, 0, 1)).toBe("朝が来た。");
    expect(sentenceAt("終わりのない文", 5, 2)).toBe("終わりのない文");
  });

  it("caps very long sentences around the word", () => {
    const long = "あ".repeat(500) + "猫" + "い".repeat(500);
    const sentence = sentenceAt(long, 500, 1);
    expect(sentence.length).toBe(300);
    expect(sentence).toContain("猫");
  });
});

describe("sentenceOfPick", () => {
  const paragraphs = ["前の段落。", "朝が来た。今しかない。猫が鳴いた。"];
  const pickOf = (key: string, surface: string, start?: number): TokenPick => ({
    key,
    token: { id: key, segments: [{ base: surface }], word: { surface, basicForm: surface }, start },
    rect: {} as DOMRect,
  });

  it("returns the sentence the tapped token sits in", () => {
    expect(sentenceOfPick(pickOf("p1-3", "しか", 6), paragraphs)).toBe("今しかない。");
  });

  it("finds the token by its text when its offset is unknown", () => {
    expect(sentenceOfPick(pickOf("p1-3", "猫"), paragraphs)).toBe("猫が鳴いた。");
  });
});
