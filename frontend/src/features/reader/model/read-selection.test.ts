import { afterEach, describe, expect, it } from "vitest";
import { readSelection } from "./read-selection";

function page() {
  document.body.innerHTML = `
    <h1>外</h1>
    <div id="text"><p data-paragraph="p0"><span role="button"><ruby>雨<rt>あめ</rt></ruby></span><span>が</span><span role="button"><ruby>降<rt>ふ</rt></ruby><span>る</span></span></p><p data-paragraph="p1"><span>傘を</span></p></div>`;
  return document.getElementById("text")!;
}

const textNode = (value: string) => {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) if (walker.currentNode.textContent === value) return walker.currentNode;
  throw new Error(`no text ${value}`);
};

function select(from: [Node, number], to: [Node, number]) {
  const selection = getSelection()!;
  selection.setBaseAndExtent(from[0], from[1], to[0], to[1]);
  return selection;
}

const range = (start: number, end: number, paragraph = "p0") => ({ kind: "range", range: { paragraph, start, end } });

afterEach(() => getSelection()?.removeAllRanges());

describe("readSelection", () => {
  it("counts the text and not its furigana", () => {
    const root = page();
    expect(readSelection(root, select([textNode("が"), 0], [textNode("る"), 1]))).toEqual(range(1, 4));
  });

  it("takes the whole word when the selection starts or ends inside its furigana", () => {
    const root = page();
    expect(readSelection(root, select([textNode("あめ"), 1], [textNode("る"), 1]))).toEqual(range(0, 4));
    expect(readSelection(root, select([textNode("あめ"), 2], [textNode("る"), 1]))).toEqual(range(1, 4));
    expect(readSelection(root, select([textNode("あめ"), 0], [textNode("あめ"), 2]))).toEqual(range(0, 1));
    expect(readSelection(root, select([textNode("雨"), 0], [textNode("ふ"), 1]))).toEqual(range(0, 3));
  });

  it("reads a backwards drag the same way", () => {
    const root = page();
    expect(readSelection(root, select([textNode("る"), 1], [textNode("が"), 0]))).toEqual(range(1, 4));
  });

  it("keeps to the paragraph when a triple click ends at the start of the next", () => {
    const root = page();
    const next = root.querySelector('[data-paragraph="p1"]')!;
    expect(readSelection(root, select([textNode("雨"), 0], [next, 0]))).toEqual(range(0, 4));
    expect(readSelection(root, select([textNode("雨"), 0], [textNode("傘を"), 0]))).toEqual(range(0, 4));
  });

  it("keeps to the next paragraph when a drag starts at the very end of one", () => {
    const root = page();
    expect(readSelection(root, select([textNode("る"), 1], [textNode("傘を"), 1]))).toEqual(range(0, 1, "p1"));
  });

  it("refuses text from two paragraphs", () => {
    const root = page();
    expect(readSelection(root, select([textNode("る"), 0], [textNode("傘を"), 1]))).toEqual({ kind: "too-long" });
  });

  it("reads nothing from an empty selection or one outside the text", () => {
    const root = page();
    expect(readSelection(root, null)).toBeNull();
    expect(readSelection(root, select([textNode("が"), 1], [textNode("が"), 1]))).toBeNull();
    expect(readSelection(root, select([textNode("外"), 0], [textNode("外"), 1]))).toBeNull();
  });
});
