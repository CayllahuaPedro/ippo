import { describe, expect, it } from "vitest";
import { intervalLabel } from "./interval-label";

const now = new Date("2026-12-14T10:00:00Z");
const after = (ms: number) => new Date(now.getTime() + ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("intervalLabel", () => {
  it.each([
    [30_000, "<1m"],
    [MIN, "1m"],
    [10 * MIN, "10m"],
    [59.8 * MIN, "1h"],
    [HOUR, "1h"],
    [5.4 * HOUR, "5h"],
    [23.7 * HOUR, "1d"],
    [DAY, "1d"],
    [4 * DAY, "4d"],
    [29 * DAY, "29d"],
    [31 * DAY, "1mo"],
    [92 * DAY, "3mo"],
    [365 * DAY, "1y"],
    [438 * DAY, "1.2y"],
  ])("labels %s ms as %s", (ms, expected) => {
    expect(intervalLabel(after(ms), now)).toBe(expected);
  });

  it("calls a time already past less than a minute", () => {
    expect(intervalLabel(after(-5 * MIN), now)).toBe("<1m");
  });
});
