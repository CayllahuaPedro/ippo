import { describe, expect, it } from "vitest";
import { MAX_NEW_PER_DAY, parseNewPerDay } from "./deck-options";

describe("parseNewPerDay", () => {
  it.each([
    ["0", 0],
    ["20", 20],
    [" 50 ", 50],
  ])("reads %j as %i", (text, value) => {
    expect(parseNewPerDay(text)).toBe(value);
  });

  it.each([[""], ["51"], ["-1"], ["2.5"], ["1e1"], ["twenty"]])("refuses %j", (text) => {
    expect(parseNewPerDay(text)).toBeNull();
  });

  it("caps the limit at 50", () => {
    expect(MAX_NEW_PER_DAY).toBe(50);
  });
});
