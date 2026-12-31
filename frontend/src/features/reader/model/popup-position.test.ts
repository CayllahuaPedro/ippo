import { describe, expect, it } from "vitest";
import { type Box, lastLineBox, POPUP_WIDTH, popupPosition } from "./popup-position";

const pane: Box = { left: 0, top: 0, width: 1000, bottom: 800 };
const word = (over: Partial<Box> = {}): Box => ({
  left: 400,
  top: 100,
  width: 60,
  bottom: 130,
  ...over,
});

describe("popupPosition", () => {
  it("centres the popup under the word", () => {
    const { left } = popupPosition(word(), pane);

    expect(left).toBe(400 + 30 - POPUP_WIDTH / 2);
  });

  it("sits below the word, not on top of it", () => {
    expect(popupPosition(word(), pane).top).toBeGreaterThan(word().bottom);
  });

  it("keeps the popup inside the left edge", () => {
    const { left } = popupPosition(word({ left: 0, width: 20 }), pane);

    expect(left).toBeGreaterThanOrEqual(0);
  });

  it("keeps the popup inside the right edge", () => {
    const { left } = popupPosition(word({ left: 980, width: 20 }), pane);

    expect(left + POPUP_WIDTH).toBeLessThanOrEqual(pane.width);
  });

  it("prefers the left edge when the pane is narrower than the popup", () => {
    // maxLeft goes negative here; clamping in the wrong order would push the
    // popup off the left of the screen instead of the right.
    const narrow: Box = { left: 0, top: 0, width: 300, bottom: 800 };

    expect(popupPosition(word({ left: 150 }), narrow).left).toBeGreaterThanOrEqual(0);
  });

  it("measures against the pane, not the viewport", () => {
    const scrolled: Box = { left: 200, top: 50, width: 1000, bottom: 800 };
    const flush = popupPosition(word({ left: 600 }), scrolled);
    const origin = popupPosition(word({ left: 400 }), pane);

    expect(flush).toEqual({ left: origin.left, top: origin.top - 50 });
  });
});

describe("lastLineBox", () => {
  it("spans the words on one line", () => {
    expect(lastLineBox([word({ left: 100, width: 40 }), word({ left: 140, width: 60 })])).toEqual(
      word({ left: 100, width: 100 }),
    );
  });

  it("uses only the last line of text that wraps", () => {
    const last = word({ left: 20, top: 160, bottom: 190, width: 80 });
    expect(lastLineBox([word({ left: 700, width: 200 }), last])).toEqual(last);
  });

  it("has nowhere to be without text", () => {
    expect(lastLineBox([])).toBeNull();
  });
});
