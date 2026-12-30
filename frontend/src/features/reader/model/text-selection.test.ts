import { describe, expect, it } from "vitest";
import type { Paragraph } from "../types";
import { MAX_SELECTION, resolveSelection } from "./text-selection";

function paragraph(...words: string[]): Paragraph {
  let start = 0;
  return {
    id: "p0",
    tokens: words.map((base, index) => {
      const token = { id: `t${index}`, segments: [{ base }], start };
      start += base.length;
      return token;
    }),
  };
}

const at = (start: number, end: number) => ({ paragraph: "p0", start, end });
const shop = paragraph("駅前", "の", "古本", "屋", "は", "。");

describe("resolveSelection", () => {
  it("grows a cut word to the whole word", () => {
    const found = resolveSelection(shop, at(4, 5));

    expect(found.text).toBe("古本");
    expect(found.raw).toBe("本");
    expect(found.range).toEqual(at(3, 5));
    expect(found.tokens.map((token) => token.id)).toEqual(["t2"]);
    expect(found.tooLong).toBe(false);
  });

  it("keeps every word a selection crosses", () => {
    const found = resolveSelection(shop, at(4, 6));

    expect(found.text).toBe("古本屋");
    expect(found.raw).toBe("本屋");
    expect(found.tokens.map((token) => token.id)).toEqual(["t2", "t3"]);
  });

  it("leaves out spaces at either end", () => {
    const found = resolveSelection(paragraph("　", "雨", "\n", "が"), at(0, 3));

    expect(found.text).toBe("雨");
    expect(found.raw).toBe("雨");
    expect(found.range).toEqual(at(1, 2));
  });

  it("has nothing to offer when only spaces are selected", () => {
    expect(resolveSelection(paragraph("　", "雨"), at(0, 1)).text).toBe("");
  });

  it("keeps the exact text of a paragraph still waiting for analysis", () => {
    const waiting: Paragraph = { id: "p0", pending: true, plain: true, tokens: [{ id: "t0", segments: [{ base: "駅前の古本屋は。" }], start: 0 }] };

    const found = resolveSelection(waiting, at(4, 6));

    expect(found.text).toBe("本屋");
    expect(found.range).toEqual(at(4, 6));
    expect(found.tokens).toEqual([]);
  });

  it("keeps the exact text of a paragraph that could not be analysed", () => {
    const failed: Paragraph = { id: "p0", tokens: [{ id: "t0", segments: [{ base: "駅前の古本屋は。" }], start: 0 }], plain: true };
    expect(resolveSelection(failed, at(4, 6)).text).toBe("本屋");
  });

  it("accepts 300 characters and refuses more, counting the grown words", () => {
    const long = paragraph("あ".repeat(MAX_SELECTION - 1), "い", "うえ");

    expect(resolveSelection(long, at(0, 300)).tooLong).toBe(false);
    expect(resolveSelection(long, at(1, 301)).tooLong).toBe(true);
  });
});
