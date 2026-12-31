import { describe, expect, it } from "vitest";
import { type SelectionState, selectionReducer } from "./selection-state";

const range = { paragraph: "p0", start: 1, end: 4 };
const none: SelectionState = { kind: "none" };
const selected = selectionReducer(none, { type: "select", read: { kind: "range", range } });

describe("selectionReducer", () => {
  it("opens the bar for selected text and the dictionary for a tapped word", () => {
    expect(selected).toEqual({ kind: "text", range, tapped: false, view: "bar" });
    expect(selectionReducer(none, { type: "tap", range })).toEqual({ kind: "text", range, tapped: true, view: "look-up" });
  });

  it("keeps the text while moving between views", () => {
    const translating = selectionReducer(selected, { type: "view", view: "translate" });
    const asking = selectionReducer(translating, { type: "view", view: "tutor" });

    expect(translating).toMatchObject({ range, view: "translate" });
    expect(asking).toMatchObject({ range, view: "tutor" });
    expect(selectionReducer(asking, { type: "close-tutor" })).toEqual({ kind: "text", range, tapped: false, view: "bar" });
  });

  it("changes nothing when the same text is selected again", () => {
    const translating = selectionReducer(selected, { type: "view", view: "translate" });
    expect(selectionReducer(translating, { type: "select", read: { kind: "range", range: { ...range } } })).toBe(translating);
  });

  it("ignores an empty browser selection", () => {
    expect(selectionReducer(selected, { type: "select", read: null })).toBe(selected);
  });

  it("reports text that is too long, and forgets it when cleared", () => {
    const long = selectionReducer(selected, { type: "select", read: { kind: "too-long" } });
    expect(long).toEqual({ kind: "too-long" });
    expect(selectionReducer(long, { type: "view", view: "translate" })).toBe(long);
    expect(selectionReducer(long, { type: "clear" })).toEqual(none);
  });
});
