import { describe, expect, it, vi } from "vitest";
import { japaneseRuns, rubyFor } from "./furigana";

describe("japaneseRuns", () => {
  it("separates Japanese from the English around it", () => {
    expect(japaneseRuns("Use 消えていく here.")).toEqual([
      { text: "Use ", japanese: false },
      { text: "消えていく", japanese: true },
      { text: " here.", japanese: false },
    ]);
  });

  it("keeps Japanese punctuation inside the run", () => {
    expect(japaneseRuns("「雪が降る」")).toEqual([{ text: "「雪が降る」", japanese: true }]);
  });

  it("returns nothing for empty text", () => {
    expect(japaneseRuns("")).toEqual([]);
  });
});

describe("rubyFor", () => {
  it("annotates only runs that hold kanji", async () => {
    const annotate = vi.fn(async () => [{ base: "雪", reading: "ゆき" }, { base: "が" }]);

    const segments = await rubyFor("Here 雪が and ですね", annotate);

    expect(annotate).toHaveBeenCalledTimes(1);
    expect(annotate).toHaveBeenCalledWith("雪が");
    expect(segments).toEqual([
      { base: "Here " },
      { base: "雪", reading: "ゆき" },
      { base: "が" },
      { base: " and " },
      { base: "ですね" },
    ]);
  });

  it("falls back to the plain run when the annotation does not match it", async () => {
    const annotate = vi.fn(async () => [{ base: "雪", reading: "ゆき" }]);

    expect(await rubyFor("雪が", annotate)).toEqual([{ base: "雪が" }]);
  });

  it("falls back to the plain run when annotation fails", async () => {
    const annotate = vi.fn(async () => {
      throw new Error("engine down");
    });

    expect(await rubyFor("雪が", annotate)).toEqual([{ base: "雪が" }]);
  });
});
