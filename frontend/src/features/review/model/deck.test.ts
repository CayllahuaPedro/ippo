import { describe, expect, it } from "vitest";
import type { DeckSummary } from "../types";
import { ALL_DECKS, anythingDue, cardTotal, deckFilter, deckHref, isJapanese, studyHref } from "./deck";

const deck = (id: string, counts: DeckSummary["counts"], total = 3): DeckSummary => ({
  id,
  title: id,
  kind: "web",
  counts,
  total,
  nextDueAt: null,
});

describe("deck helpers", () => {
  it("links a deck to its overview and every deck to the shared study screen", () => {
    expect(deckHref("Ab-12_x")).toBe("/review/Ab-12_x");
    expect(deckHref(ALL_DECKS)).toBe("/review/all");
  });

  it("links a deck to its study screen", () => {
    expect(studyHref("Ab-12_x")).toBe("/review/Ab-12_x/study");
  });

  it("studies every deck for the shared segment and one deck otherwise", () => {
    expect(deckFilter(ALL_DECKS)).toBeUndefined();
    expect(deckFilter("Ab-12_x")).toBe("Ab-12_x");
  });

  it("knows when any deck has a card to study now", () => {
    expect(anythingDue([deck("a", { new: 0, learning: 0, due: 0 })])).toBe(false);
    expect(anythingDue([deck("a", { new: 0, learning: 0, due: 0 }), deck("b", { new: 0, learning: 1, due: 0 })])).toBe(
      true,
    );
  });

  it("adds up every card in every deck", () => {
    expect(cardTotal([deck("a", { new: 0, learning: 0, due: 0 }, 4), deck("b", { new: 1, learning: 0, due: 0 }, 7)])).toBe(
      11,
    );
  });

  it("recognises a Japanese title", () => {
    expect(isJapanese("吾輩は猫である")).toBe(true);
    expect(isJapanese("ねこ日和")).toBe(true);
    expect(isJapanese("Cats of Tokyo")).toBe(false);
  });
});
