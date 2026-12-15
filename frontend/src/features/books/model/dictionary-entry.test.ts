import type { DictEntry } from "ippo-extension/core/types";
import { describe, expect, it } from "vitest";
import { glossOf, toDictionaryEntry } from "./dictionary-entry";

const entry = (id: string, extra: Partial<DictEntry> = {}): DictEntry => ({
  id,
  kanji: ["雪"],
  kana: ["ゆき"],
  forms: ["雪", "ゆき"],
  common: true,
  senses: [
    { pos: ["n"], gloss: ["snow"] },
    { pos: ["n"], gloss: ["snowfall", "snow cover"] },
    { pos: ["n"], gloss: ["white hair"] },
    { pos: ["n"], gloss: ["fourth"] },
  ],
  ...extra,
});

const word = { surface: "雪", basicForm: "雪", reading: "ユキ" };

describe("toDictionaryEntry", () => {
  it("prefers the entry the analysis resolved the word to", () => {
    const result = toDictionaryEntry(
      { entries: [entry("1"), entry("2", { kanji: ["行き"], kana: ["ゆき"] })], accentPos: 2, posTags: {} },
      word,
      "jmdict:2",
      "known",
    );
    expect(result?.id).toBe("jmdict:2");
    expect(result?.lemma).toBe("行き");
  });

  it("maps glosses, pitch and the derivation", () => {
    const result = toDictionaryEntry(
      { entries: [entry("1")], accentPos: 2, posTags: {} },
      { surface: "雪の", basicForm: "雪", reading: "ユキ" },
      "jmdict:1",
      "learning",
    );
    expect(result).toEqual({
      id: "jmdict:1",
      lemma: "雪",
      kana: "ゆき",
      pitchDrop: 1,
      pitchLabel: "Pitch 2",
      glosses: ["snow", "snowfall, snow cover", "white hair"],
      state: "learning",
      frequencyRank: null,
      derivation: ["雪の", "雪"],
      kanji: null,
    });
  });

  it("labels flat and unknown pitch", () => {
    const flat = toDictionaryEntry({ entries: [entry("1")], accentPos: 0, posTags: {} }, word, "jmdict:1", "known");
    expect(flat).toMatchObject({ pitchDrop: null, pitchLabel: "Heiban" });
    const unknown = toDictionaryEntry({ entries: [entry("1")], accentPos: null, posTags: {} }, word, "jmdict:1", "known");
    expect(unknown).toMatchObject({ pitchDrop: null, pitchLabel: "Pitch unknown" });
  });

  it("uses the reading from the text when the entry has several", () => {
    const result = toDictionaryEntry(
      { entries: [entry("1", { kanji: ["日"], kana: ["ひ", "にち"] })], accentPos: null, posTags: {} },
      { surface: "日", basicForm: "日", reading: "ニチ" },
      "jmdict:1",
      "known",
    );
    expect(result?.kana).toBe("にち");
  });

  it("returns null when the dictionary has nothing", () => {
    expect(toDictionaryEntry({ entries: [], accentPos: null, posTags: {} }, word, "jmdict:1", "known")).toBeNull();
  });
});

describe("glossOf", () => {
  it("joins the glosses the way the extension does for cards", () => {
    expect(glossOf(["snow", "snowfall, snow cover"])).toBe("snow; snowfall, snow cover");
  });
});
