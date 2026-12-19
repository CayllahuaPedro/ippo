import type { DictEntry } from "ippo-extension/core/types";
import { describe, expect, it } from "vitest";
import { glossOf, toDictionaryEntry, toNameEntry } from "./dictionary-entry";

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
      accent: 2,
      pitchLabel: "Odaka [2]",
      glosses: ["snow", "snowfall, snow cover", "white hair"],
      state: "learning",
      frequencyRank: null,
      derivation: ["雪の", "雪"],
      kanji: null,
    });
  });

  it("labels flat and unknown pitch", () => {
    const flat = toDictionaryEntry({ entries: [entry("1")], accentPos: 0, posTags: {} }, word, "jmdict:1", "known");
    expect(flat).toMatchObject({ accent: 0, pitchLabel: "Heiban [0]" });
    const unknown = toDictionaryEntry({ entries: [entry("1")], accentPos: null, posTags: {} }, word, "jmdict:1", "known");
    expect(unknown).toMatchObject({ accent: null, pitchLabel: "Pitch unknown" });
  });

  it("names the pattern from the mora count of the reading", () => {
    const head = toDictionaryEntry({ entries: [entry("1")], accentPos: 1, posTags: {} }, word, "jmdict:1", "known");
    expect(head).toMatchObject({ accent: 1, pitchLabel: "Atamadaka [1]" });
    const otosu = toDictionaryEntry(
      { entries: [entry("1", { kanji: ["落とす"], kana: ["おとす"] })], accentPos: 2, posTags: {} },
      { surface: "落とし", basicForm: "落とす", reading: "オトシ" },
      "jmdict:1",
      "known",
    );
    expect(otosu).toMatchObject({ accent: 2, pitchLabel: "Nakadaka [2]" });
  });

  it("treats an accent past the end of the word as unknown", () => {
    const result = toDictionaryEntry({ entries: [entry("1")], accentPos: 5, posTags: {} }, word, "jmdict:1", "known");
    expect(result).toMatchObject({ accent: null, pitchLabel: "Pitch unknown" });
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

  describe("parts", () => {
    const ame = entry("1171900", { kanji: ["雨"], kana: ["あめ"], senses: [{ pos: ["n"], gloss: ["rain"] }] });
    const ga = entry("2028930", { kanji: [], kana: ["が"], senses: [{ pos: ["prt"], gloss: ["indicates the subject"] }] });
    const furuFall = entry("1184450", {
      kanji: ["降る"],
      kana: ["ふる"],
      senses: [{ pos: ["v5r"], gloss: ["to fall", "to come down"] }],
    });
    const furuOld = entry("1282790", { kanji: ["古る"], kana: ["ふる"], senses: [{ pos: ["v5r"], gloss: ["to age"] }] });
    const expression = entry("2851949", { kanji: ["雨が降る"], kana: ["あめがふる"], senses: [{ pos: ["exp"], gloss: ["to rain"] }] });
    const lookup = {
      entries: [expression],
      accentPos: null,
      posTags: {},
      parts: [
        { word: "雨", reading: "あめ", entries: [ame], accentPos: 1 },
        { word: "が", reading: "が", entries: [ga], accentPos: null },
        { word: "降る", reading: "ふっ", entries: [furuOld, furuFall], accentPos: 0 },
      ],
    };
    const expressionWord = { surface: "雨が降っ", basicForm: "雨が降る", reading: "アメガフッ" };

    it("lists the parts resolved as items and skips the rest", () => {
      const result = toDictionaryEntry(lookup, expressionWord, "jmdict:2851949", "unknown", [
        "jmdict:1171900",
        "jmdict:1184450",
      ]);
      expect(result?.parts).toEqual([
        { id: "jmdict:1171900", lemma: "雨", kana: "あめ", gloss: "rain", accent: 1, pitchLabel: "Atamadaka [1]" },
        { id: "jmdict:1184450", lemma: "降る", kana: "ふる", gloss: "to fall", accent: 0, pitchLabel: "Heiban [0]" },
      ]);
    });

    it("gives an expression no pitch of its own", () => {
      const result = toDictionaryEntry(lookup, expressionWord, "jmdict:2851949", "unknown");
      expect(result).toMatchObject({ accent: null, pitchLabel: null });
    });

    it("keeps the pitch of a compound the pitch dictionary knows", () => {
      const result = toDictionaryEntry({ ...lookup, accentPos: 2 }, expressionWord, "jmdict:2851949", "unknown");
      expect(result).toMatchObject({ accent: 2, pitchLabel: "Nakadaka [2]" });
    });

    it("falls back to each part's first entry when no part was resolved", () => {
      const result = toDictionaryEntry(
        {
          ...lookup,
          parts: [
            { word: "雨", reading: "あめ", entries: [ame], accentPos: null },
            { word: "x", entries: [], accentPos: null },
          ],
        },
        expressionWord,
        "jmdict:2851949",
        "unknown",
      );
      expect(result?.parts).toEqual([{ id: "jmdict:1171900", lemma: "雨", kana: "あめ", gloss: "rain" }]);
    });

    it("leaves parts out when the lookup has none", () => {
      expect(toDictionaryEntry({ entries: [entry("1")], accentPos: null, posTags: {} }, word, "jmdict:1", "known")).not.toHaveProperty("parts");
    });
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

describe("toNameEntry", () => {
  const nogi = { id: "1", kanji: ["乃木"], kana: ["のぎ", "のき"], forms: ["乃木"], types: ["surname", "place"], gloss: ["Nogi", "Noki"] };
  const lookup = { entries: [], accentPos: null, posTags: {}, names: [nogi] };

  it("shows the name with the reading the text uses, its kinds and romanizations", () => {
    expect(toNameEntry(lookup, { surface: "乃木", basicForm: "乃木", reading: "ノキ" })).toMatchObject({
      lemma: "乃木",
      kana: "のき",
      glosses: ["Nogi", "Noki"],
      state: "known",
      name: { kinds: ["surname", "place"] },
    });
  });

  it("falls back to the tokenizer's reading when no name dictionary entry matches", () => {
    const entry = toNameEntry({ ...lookup, names: [] }, { surface: "余接", basicForm: "余接", reading: "ヨセツ" });
    expect(entry).toMatchObject({ kana: "よせつ", glosses: [], name: { kinds: [] } });
  });

  it("has nothing to show without any reading", () => {
    expect(toNameEntry({ ...lookup, names: [] }, { surface: "余接", basicForm: "余接" })).toBeNull();
  });
});
