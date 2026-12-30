import { describe, expect, it } from "vitest";
import { waitText } from "./wait";

describe("waitText", () => {
  it.each([
    [21_000, "in 6 hours"],
    [3_600, "in 1 hour"],
    [3_590, "in 1 hour"],
    [600, "in 10 minutes"],
    [20, "in 1 minute"],
  ])("rounds %i seconds up", (seconds, text) => {
    expect(waitText(seconds)).toBe(text);
  });
});
