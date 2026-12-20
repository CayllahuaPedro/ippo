import { describe, expect, it } from "vitest";
import { FLAGS, flagOf } from "./flags";

describe("FLAGS", () => {
  it("follows Anki's seven colors in order", () => {
    expect(FLAGS.map((f) => f.name)).toEqual(["Red", "Orange", "Green", "Blue", "Pink", "Turquoise", "Purple"]);
    expect(FLAGS.map((f) => f.flag)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(FLAGS[0]!.color).toBe("var(--flag-1)");
  });

  it("finds a flag by number, and none for 0", () => {
    expect(flagOf(4)?.name).toBe("Blue");
    expect(flagOf(0)).toBeNull();
  });
});
