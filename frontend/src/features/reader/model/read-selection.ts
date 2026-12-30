import type { TextRange } from "./text-selection";

export type ReadSelection = { kind: "range"; range: TextRange } | { kind: "too-long" } | null;

function offsetIn(paragraph: Element, node: Node, offset: number): number {
  const before = document.createRange();
  before.setStart(paragraph, 0);
  before.setEnd(node, offset);
  const content = before.cloneContents();
  content.querySelectorAll("rt").forEach((reading) => reading.remove());
  return content.textContent?.length ?? 0;
}

function within(paragraph: Element, selected: Range): TextRange {
  const part = document.createRange();
  part.selectNodeContents(paragraph);
  if (selected.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
    part.setStart(selected.startContainer, selected.startOffset);
  }
  if (selected.compareBoundaryPoints(Range.END_TO_END, part) < 0) {
    part.setEnd(selected.endContainer, selected.endOffset);
  }
  return {
    paragraph: paragraph.getAttribute("data-paragraph") ?? "",
    start: offsetIn(paragraph, part.startContainer, part.startOffset),
    end: offsetIn(paragraph, part.endContainer, part.endOffset),
  };
}

/** The selection's range, widened to the word when it starts on a reading: in
 *  the page a reading comes after its word, so the word would be left out. */
function wordRange(selection: Selection): Range {
  const range = selection.getRangeAt(0).cloneRange();
  const { startContainer: node, startOffset } = range;
  const ruby = node.parentElement?.closest("rt")?.closest("ruby");
  if (ruby && startOffset < (node.textContent?.length ?? 0)) range.setStartBefore(ruby);
  return range;
}

/** The browser's selection as offsets in the text of `root`, furigana left out. */
export function readSelection(root: Element, selection: Selection | null): ReadSelection {
  if (!selection?.rangeCount || selection.isCollapsed || !root.contains(selection.anchorNode)) return null;

  const selected = wordRange(selection);
  const ranges = [...root.querySelectorAll("[data-paragraph]")]
    .filter((paragraph) => selected.intersectsNode(paragraph))
    .map((paragraph) => within(paragraph, selected))
    .filter(({ start, end }) => end > start);

  if (ranges.length > 1) return { kind: "too-long" };
  return ranges[0] ? { kind: "range", range: ranges[0] } : null;
}
