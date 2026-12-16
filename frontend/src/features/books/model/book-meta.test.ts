import { describe, expect, it } from "vitest";
import { chapterName, lastOpenedLabel, progressLabel } from "./book-meta";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 14, 12);

describe("lastOpenedLabel", () => {
  it("says when a book has never been opened", () => {
    expect(lastOpenedLabel(null, now)).toBe("Not opened yet");
  });

  it("speaks in minutes, hours and days while recent", () => {
    expect(lastOpenedLabel(now - 20_000, now)).toBe("Opened just now");
    expect(lastOpenedLabel(now - 5 * 60_000, now)).toBe("Opened 5 minutes ago");
    expect(lastOpenedLabel(now - 3 * 3_600_000, now)).toBe("Opened 3 hours ago");
    expect(lastOpenedLabel(now - DAY, now)).toBe("Opened yesterday");
    expect(lastOpenedLabel(now - 4 * DAY, now)).toBe("Opened 4 days ago");
  });

  it("gives a date once it is weeks old", () => {
    expect(lastOpenedLabel(Date.UTC(2026, 9, 2, 12), now)).toBe("Opened Oct 2");
  });
});

describe("progressLabel", () => {
  it("rounds to whole percent and never shows 100 before the end", () => {
    expect(progressLabel(0)).toBe("0%");
    expect(progressLabel(0.344)).toBe("34%");
    expect(progressLabel(0.996)).toBe("99%");
    expect(progressLabel(1)).toBe("100%");
  });
});

describe("chapterName", () => {
  it("keeps a chapter's own title", () => {
    expect(chapterName(["序章", "第一話"], 1)).toBe("第一話");
  });

  it("drops a title that only restates the chapter number", () => {
    expect(chapterName(["Chapter 1", "Chapter 2", "Chapter 3"], 2)).toBeNull();
  });

  it("keeps a numbered title that belongs to another position", () => {
    expect(chapterName(["Prologue", "Chapter 1"], 1)).toBe("Chapter 1");
  });

  it("has no name for a missing or blank title", () => {
    expect(chapterName([" "], 0)).toBeNull();
    expect(chapterName([], 4)).toBeNull();
  });
});
