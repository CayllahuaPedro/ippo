import { describe, expect, it } from "vitest";
import { rubySegments } from "./ruby";

describe("rubySegments", () => {
  it("leaves kana-only words without ruby", () => {
    expect(rubySegments("これ", "これ")).toEqual([{ base: "これ" }]);
    expect(rubySegments("コーヒー", null)).toEqual([{ base: "コーヒー" }]);
  });

  it("puts the whole reading over an all-kanji word", () => {
    expect(rubySegments("電車", "でんしゃ")).toEqual([{ base: "電車", reading: "でんしゃ" }]);
  });

  it("keeps okurigana out of the ruby", () => {
    expect(rubySegments("食べる", "たべる")).toEqual([{ base: "食", reading: "た" }, { base: "べる" }]);
  });

  it("keeps a kana prefix out of the ruby", () => {
    expect(rubySegments("お茶", "おちゃ")).toEqual([{ base: "お" }, { base: "茶", reading: "ちゃ" }]);
  });

  it("falls back to whole-word ruby when the kana do not line up", () => {
    expect(rubySegments("今日は", "きょうわ")).toEqual([{ base: "今日は", reading: "きょうわ" }]);
  });

  it("shows no ruby for kanji without a reading", () => {
    expect(rubySegments("峠", null)).toEqual([{ base: "峠" }]);
  });
});
