import { type RefObject, useLayoutEffect } from "react";
import type { TextRange } from "../model/text-selection";

export const PLAIN_MARK = "plain-mark";

/** Marks part of a text without splitting its node, which would drop the
 *  browser's own selection and, on a phone, the handles that extend it. */
export function usePlainMark(ref: RefObject<HTMLElement | null>, marked: Pick<TextRange, "start" | "end"> | null) {
  const start = marked?.start;
  const end = marked?.end;

  useLayoutEffect(() => {
    const text = ref.current?.firstChild;
    if (start === undefined || end === undefined || !text || typeof Highlight === "undefined") return;
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, end);
    CSS.highlights.set(PLAIN_MARK, new Highlight(range));
    return () => {
      CSS.highlights.delete(PLAIN_MARK);
    };
  }, [ref, start, end]);
}
