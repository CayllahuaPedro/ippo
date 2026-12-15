import { describe, expect, it } from "vitest";
import { splitAround } from "./highlight";

describe("splitAround", () => {
  it("splits the sentence around the first appearance of the word", () => {
    expect(splitAround("猫が猫を見た", "猫")).toEqual({ before: "", match: "猫", after: "が猫を見た" });
  });

  it("leaves the sentence whole when the word is not in it", () => {
    expect(splitAround("食べました", "食べる")).toEqual({ before: "食べました", match: "", after: "" });
  });
});
