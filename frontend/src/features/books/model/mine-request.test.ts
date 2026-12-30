import { describe, expect, it } from "vitest";
import { dictionary } from "@/features/reader";
import { mineRequest } from "./mine-request";

describe("mineRequest", () => {
  it("builds a book card like the extension does", () => {
    const entry = { ...dictionary.yuki, id: "jmdict:1", glosses: ["snow", "snowfall"] };
    expect(
      mineRequest({
        entry,
        sentence: "雪が降る。",
        translation: "Nieva.",
        sentenceRuby: [{ base: "雪", reading: "ゆき" }, { base: "が降る。" }],
        book: { id: "b1", title: "雪国" },
        position: { chapter: 2, paragraph: 11 },
        origin: "http://app.test",
      }),
    ).toEqual({
      itemId: "jmdict:1",
      ambiguous: false,
      word: entry.lemma,
      reading: entry.kana,
      gloss: "snow; snowfall",
      sentence: "雪が降る。",
      translation: "Nieva.",
      pitchAccent: entry.accent,
      sentenceRuby: [{ base: "雪", reading: "ゆき" }, { base: "が降る。" }],
      source: {
        kind: "epub",
        title: "雪国",
        url: "http://app.test/reader/b1",
        position: "chapter 3, paragraph 12",
      },
    });
  });
});
