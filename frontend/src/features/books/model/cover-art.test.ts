import { describe, expect, it } from "vitest";
import { COVER_PALETTES, coverArt, hashString } from "./cover-art";

describe("hashString", () => {
  it("is stable for the same text and differs for different text", () => {
    expect(hashString("こころ")).toBe(hashString("こころ"));
    expect(hashString("こころ")).not.toBe(hashString("坊っちゃん"));
  });

  it("returns an unsigned 32-bit integer", () => {
    for (const text of ["", "a", "吾輩は猫である", "x".repeat(500)]) {
      const hash = hashString(text);
      expect(Number.isInteger(hash)).toBe(true);
      expect(hash).toBeGreaterThanOrEqual(0);
      expect(hash).toBeLessThan(2 ** 32);
    }
  });
});

describe("coverArt", () => {
  it("gives a book the same cover every time", () => {
    expect(coverArt("羅生門", "芥川龍之介")).toEqual(coverArt("羅生門", "芥川龍之介"));
  });

  it("picks its palette from the curated set", () => {
    expect(COVER_PALETTES).toContainEqual(coverArt("羅生門", null).palette);
  });

  it("spreads different titles across the palettes", () => {
    const titles = [
      "こころ",
      "坊っちゃん",
      "羅生門",
      "雪国",
      "人間失格",
      "銀河鉄道の夜",
      "山月記",
      "舞姫",
      "檸檬",
      "蜘蛛の糸",
    ];
    const palettes = new Set(titles.map((title) => coverArt(title, null).palette.name));
    expect(palettes.size).toBeGreaterThanOrEqual(4);
  });

  it("sets Japanese titles vertically and Latin titles across", () => {
    expect(coverArt("こころ", null).orientation).toBe("vertical");
    expect(coverArt("Kokoro", null).orientation).toBe("horizontal");
  });

  it("scales the title down as it grows longer", () => {
    expect(coverArt("檸檬", null).titleSize).toBe("lg");
    expect(coverArt("銀河鉄道の夜", null).titleSize).toBe("md");
    expect(coverArt("吾輩は猫である、名前はまだ無い", null).titleSize).toBe("sm");
  });
});
