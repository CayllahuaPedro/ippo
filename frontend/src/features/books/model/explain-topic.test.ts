import { describe, expect, it } from "vitest";
import { resolveSelection, type Paragraph } from "@/features/reader";
import { explainTopic } from "./explain-topic";

const texts = ["朝が来た。猫が鳴いた。"];
const paragraph: Paragraph = {
  id: "p0",
  tokens: ["朝", "が", "来た", "。", "猫", "が", "鳴いた", "。"].map((base, index, all) => ({
    id: `t${index}`,
    segments: [{ base }],
    start: all.slice(0, index).join("").length,
  })),
};
const book = { id: "b", title: "本" };
const at = (start: number, end: number) => resolveSelection(paragraph, { paragraph: "p0", start, end });

describe("explainTopic", () => {
  it("sends the whole sentence around a tapped word, with the word", () => {
    expect(explainTopic({ book, selected: at(7, 10), tapped: true, lemma: "鳴く", texts })).toEqual({
      bookId: "b",
      bookTitle: "本",
      sentence: "猫が鳴いた。",
      focusWord: "鳴く",
    });
  });

  it("falls back to the word as written while its entry is not known", () => {
    expect(explainTopic({ book, selected: at(7, 10), tapped: true, lemma: undefined, texts }).focusWord).toBe("鳴いた");
  });

  it("sends exactly the text that was selected", () => {
    expect(explainTopic({ book, selected: at(5, 7), tapped: false, lemma: undefined, texts })).toEqual({
      bookId: "b",
      bookTitle: "本",
      sentence: "猫が",
    });
  });
});
