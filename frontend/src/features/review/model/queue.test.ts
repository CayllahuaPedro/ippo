import { describe, expect, it } from "vitest";
import type { CardState } from "../types";
import { progressOf, queueCounts, queueOf } from "./queue";

const withState = (state: CardState) => ({ state });

describe("queueOf", () => {
  it.each([
    ["new", "new"],
    ["learning", "learning"],
    ["relearning", "learning"],
    ["review", "due"],
  ] as const)("puts a %s card in the %s queue", (state, queue) => {
    expect(queueOf(withState(state))).toBe(queue);
  });
});

describe("queueCounts", () => {
  it("counts the cards left in each queue", () => {
    const cards = (["new", "new", "learning", "relearning", "review"] as const).map(withState);
    expect(queueCounts(cards)).toEqual({ new: 2, learning: 2, due: 1 });
  });

  it("is all zero for an empty queue", () => {
    expect(queueCounts([])).toEqual({ new: 0, learning: 0, due: 0 });
  });
});

describe("progressOf", () => {
  it("is the share of the session already reviewed", () => {
    expect(progressOf(3, 1)).toBe(0.75);
    expect(progressOf(0, 4)).toBe(0);
    expect(progressOf(0, 0)).toBe(0);
  });
});
