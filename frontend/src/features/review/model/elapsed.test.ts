import { describe, expect, it } from "vitest";
import { formatElapsed } from "./elapsed";

describe("formatElapsed", () => {
  it.each([
    [0, "0:00"],
    [7, "0:07"],
    [59, "0:59"],
    [60, "1:00"],
    [754, "12:34"],
  ])("shows %i seconds as %s", (seconds, text) => {
    expect(formatElapsed(seconds)).toBe(text);
  });
});
