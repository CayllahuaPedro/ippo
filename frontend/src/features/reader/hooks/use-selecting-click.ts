import { useMemo } from "react";

const currentRange = () => {
  const selection = getSelection();
  return selection && !selection.isCollapsed ? selection.getRangeAt(0).cloneRange() : null;
};

const sameRange = (a: Range, b: Range) =>
  a.startContainer === b.startContainer &&
  a.startOffset === b.startOffset &&
  a.endContainer === b.endContainer &&
  a.endOffset === b.endOffset;

/** Tells a click that ends a text selection from a tap. Asking only whether text is
 *  selected is not enough: Chrome keeps an old selection until after the click. */
export function useSelectingClick() {
  return useMemo(() => {
    let before: Range | null = null;
    return {
      onPointerDown: () => {
        before = currentRange();
      },
      selected: () => {
        const after = currentRange();
        return after !== null && !(before && sameRange(before, after));
      },
    };
  }, []);
}
