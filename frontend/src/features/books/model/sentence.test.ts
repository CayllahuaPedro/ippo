import { describe, expect, it } from "vitest";
import { sentenceAt } from "./sentence";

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
