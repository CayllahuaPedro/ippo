import { describe, expect, it } from "vitest";
import { readingProgress } from "./progress";

describe("readingProgress", () => {
  it("measures characters read across chapters", () => {
    expect(readingProgress([100, 300], { chapter: 1, charsIntoChapter: 100 })).toBe(0.5);
  });

  it("stays between zero and one", () => {
    expect(readingProgress([100], { chapter: 0, charsIntoChapter: 0 })).toBe(0);
    expect(readingProgress([100], { chapter: 3, charsIntoChapter: 500 })).toBe(1);
    expect(readingProgress([], { chapter: 0, charsIntoChapter: 0 })).toBe(0);
  });
});
