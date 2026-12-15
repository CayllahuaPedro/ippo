import { describe, expect, it } from "vitest";
import { pitchContour, pitchName } from "./pitch";

const shape = (kana: string, accent: number) =>
  pitchContour(kana, accent)
    .map(({ mora, high, drop }) => `${mora}${high ? "H" : "L"}${drop ? "↓" : ""}`)
    .join(" ");

describe("pitchName", () => {
  it("names each pattern with its accent number", () => {
    expect(pitchName("いま", 1)).toBe("Atamadaka [1]");
    expect(pitchName("ふる", 0)).toBe("Heiban [0]");
    expect(pitchName("おとす", 2)).toBe("Nakadaka [2]");
    expect(pitchName("ゆき", 2)).toBe("Odaka [2]");
  });

  it("counts mora rather than characters", () => {
    expect(pitchName("きょう", 2)).toBe("Odaka [2]");
    expect(pitchName("がっこう", 4)).toBe("Odaka [4]");
    expect(pitchName("おとうと", 4)).toBe("Odaka [4]");
    expect(pitchName("おとうと", 3)).toBe("Nakadaka [3]");
    expect(pitchName("コーヒー", 3)).toBe("Nakadaka [3]");
  });

  it("gives no name to an accent past the end of the word", () => {
    expect(pitchName("いま", 3)).toBeNull();
    expect(pitchName("いま", -1)).toBeNull();
  });
});

describe("pitchContour", () => {
  it("keeps heiban high after the first mora, with no drop", () => {
    expect(shape("ふる", 0)).toBe("ふL るH");
    expect(shape("さかな", 0)).toBe("さL かH なH");
  });

  it("keeps a one-mora heiban word high", () => {
    expect(shape("ひ", 0)).toBe("ひH");
  });

  it("starts atamadaka high and drops after the first mora", () => {
    expect(shape("いま", 1)).toBe("いH↓ まL");
  });

  it("rises after the first mora and drops after the accented one", () => {
    expect(shape("おとす", 2)).toBe("おL とH↓ すL");
    expect(shape("おとうと", 3)).toBe("おL とH うH↓ とL");
    expect(shape("ゆき", 2)).toBe("ゆL きH↓");
  });

  it("joins small kana to the mora before them", () => {
    expect(shape("きょう", 1)).toBe("きょH↓ うL");
    expect(shape("がっこう", 0)).toBe("がL っH こH うH");
  });
});
