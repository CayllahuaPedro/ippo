/** Geometry the dictionary popup needs, as plain numbers. */
export type Box = {
  left: number;
  top: number;
  width: number;
  bottom: number;
};

export const POPUP_WIDTH = 372;

const GAP = 14;
const MARGIN = 16;

/**
 * Places the dictionary popup under the word it explains.
 *
 * Centred on the word, then pulled back inside the reading pane so it never
 * hangs off an edge — a word at the start of a line would otherwise open a
 * popup half outside the page.
 */
export function popupPosition(
  word: Box,
  pane: Box,
  width: number = POPUP_WIDTH,
): { left: number; top: number } {
  const centred = word.left - pane.left + word.width / 2 - width / 2;
  const maxLeft = pane.width - width - MARGIN;

  return {
    // `Math.min` first, then `Math.max`: in a pane too narrow for the popup,
    // maxLeft goes below MARGIN and the left edge must still win.
    left: Math.max(MARGIN, Math.min(centred, maxLeft)),
    top: word.bottom - pane.top + GAP,
  };
}

/** The part of marked text on its last line, given its boxes in reading order. */
export function lastLineBox(boxes: Box[]): Box | null {
  const last = boxes.at(-1);
  if (!last) return null;
  const line = boxes.filter((box) => box.top < last.bottom && box.bottom > last.top);
  const left = Math.min(...line.map((box) => box.left));
  const right = Math.max(...line.map((box) => box.left + box.width));
  return { left, top: last.top, width: right - left, bottom: last.bottom };
}
