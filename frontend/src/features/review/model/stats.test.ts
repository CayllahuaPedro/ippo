import { describe, expect, it } from "vitest";
import { axisTop, heatmapGrid, levelsOf, percent, weekdayOf } from "./stats";

const daysFrom = (start: string, counts: number[]) =>
  counts.map((count, i) => ({
    date: new Date(Date.parse(`${start}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
    count,
  }));

describe("heatmapGrid", () => {
  it("starts weeks on Monday and wraps after Sunday", () => {
    expect(weekdayOf("2026-12-14")).toBe(0);
    const { cells, weeks } = heatmapGrid(daysFrom("2026-12-12", [1, 1, 1]));
    expect(cells.map((c) => [c.week, c.weekday])).toEqual([[0, 5], [0, 6], [1, 0]]);
    expect(weeks).toBe(2);
  });

  it("names each month once, over its first full week", () => {
    const { months } = heatmapGrid(daysFrom("2026-01-01", Array(365).fill(0)));
    expect(months.map((m) => m.label)).toEqual(
      ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    );
  });
});

describe("levelsOf", () => {
  it("shades by quarter, so an outlier doesn't flatten the rest", () => {
    expect(levelsOf(daysFrom("2026-12-01", [0, 1, 2, 3, 500]))).toEqual([0, 1, 2, 3, 4]);
  });

  it("gives equal days the same shade", () => {
    expect(levelsOf(daysFrom("2026-12-01", [5, 5, 0]))).toEqual([1, 1, 0]);
  });
});

describe("axisTop", () => {
  it.each([[0, 2], [2, 2], [3, 4], [7, 10], [11, 20], [40, 40], [41, 100]])("rounds %i up to %i", (max, top) => {
    expect(axisTop(max)).toBe(top);
  });
});

describe("percent", () => {
  it("has nothing to say without reviews", () => {
    expect(percent({ passed: 0, total: 0 })).toBeNull();
    expect(percent({ passed: 9, total: 10 })).toBe("90%");
  });
});
