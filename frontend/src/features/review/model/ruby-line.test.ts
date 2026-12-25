import { describe, expect, it } from "vitest";
import { rubyRuns } from "./ruby-line";

const neko = { base: "猫", reading: "ねこ" };

describe("rubyRuns", () => {
  it("marks the word across its kanji and its okurigana, and no further", () => {
    const segments = [{ base: "朝に" }, { base: "食", reading: "た" }, { base: "べるパン" }];
    expect(rubyRuns(segments, "食べる")).toEqual([
      { marked: false, segments: [{ base: "朝に" }] },
      { marked: true, segments: [{ base: "食", reading: "た" }, { base: "べる" }] },
      { marked: false, segments: [{ base: "パン" }] },
    ]);
  });

  it("marks nothing when the sentence has the word in another form", () => {
    expect(rubyRuns([neko, { base: "だ" }], "犬")).toEqual([{ marked: false, segments: [neko, { base: "だ" }] }]);
    expect(rubyRuns([neko], "")).toEqual([{ marked: false, segments: [neko] }]);
  });

  it("marks a whole reading even when the word is only part of it", () => {
    expect(rubyRuns([{ base: "今日は", reading: "きょうわ" }], "今日")).toEqual([
      { marked: true, segments: [{ base: "今日は", reading: "きょうわ" }] },
    ]);
  });

  it("never loses a character", () => {
    const segments = [{ base: "猫と" }, neko, { base: "と猫" }];
    const text = rubyRuns(segments, "猫").flatMap((run) => run.segments).map((s) => s.base).join("");
    expect(text).toBe("猫と猫と猫");
  });
});
