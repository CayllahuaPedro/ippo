import { describe, expect, it } from "vitest";
import { applyEdit } from "./apply-edit";

const card = { reading: "ねこ", notes: "", pitchAccent: 1, sentenceRuby: [{ base: "猫", reading: "ねこ" }] };

describe("applyEdit", () => {
  it("drops the furigana with its sentence and the pitch with its reading", () => {
    expect(applyEdit(card, { sentence: "犬" })).toMatchObject({ sentenceRuby: null, pitchAccent: 1 });
    expect(applyEdit(card, { reading: "ネコ" })).toMatchObject({ reading: "ネコ", pitchAccent: null });
  });

  it("keeps both through any other edit", () => {
    expect(applyEdit(card, { notes: "ep. 3" })).toEqual({ ...card, notes: "ep. 3" });
  });
});
