import { describe, expect, it } from "vitest";
import { dueIn } from "./due-in";

const now = new Date("2026-12-14T10:00:00Z");

describe("dueIn", () => {
  it.each([
    ["2026-12-14T10:00:30Z", "in less than a minute"],
    ["2026-12-14T10:01:00Z", "in 1 minute"],
    ["2026-12-14T10:10:00Z", "in 10 minutes"],
    ["2026-12-14T13:00:00Z", "in 3 hours"],
    ["2026-12-18T10:00:00Z", "in 4 days"],
  ])("says when %s comes due", (at, expected) => {
    expect(dueIn(at, now)).toBe(expected);
  });
});
