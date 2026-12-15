import { describe, expect, it } from "vitest";
import { DEFAULT_TEXT_SIZE, isTextSize, stepTextSize, TEXT_SIZES, textScale, textSizeStep } from "./text-size";

describe("text sizes", () => {
  it("offers six steps, smallest first", () => {
    expect(TEXT_SIZES).toEqual([16, 18, 20, 23, 26, 30]);
  });

  it("defaults to the size the reader was designed at", () => {
    expect(DEFAULT_TEXT_SIZE).toBe(23);
    expect(textScale(DEFAULT_TEXT_SIZE)).toBe(1);
  });

  it("scales every layout in proportion to the chosen size", () => {
    expect(textScale(30)).toBeCloseTo(30 / 23);
    expect(textScale(16)).toBeCloseTo(16 / 23);
  });
});

describe("stepTextSize", () => {
  it("moves one step up", () => {
    expect(stepTextSize(23, 1)).toBe(26);
  });

  it("moves one step down", () => {
    expect(stepTextSize(23, -1)).toBe(20);
  });

  it("stops at the largest size", () => {
    expect(stepTextSize(30, 1)).toBe(30);
  });

  it("stops at the smallest size", () => {
    expect(stepTextSize(16, -1)).toBe(16);
  });
});

describe("textSizeStep", () => {
  it("counts steps from one", () => {
    expect(textSizeStep(16)).toBe(1);
    expect(textSizeStep(30)).toBe(6);
  });
});

describe("isTextSize", () => {
  it("accepts only the offered sizes", () => {
    expect(isTextSize(20)).toBe(true);
    expect(isTextSize(21)).toBe(false);
    expect(isTextSize("20")).toBe(false);
  });
});
