import { type RefObject, useEffect, useRef, useState } from "react";
import { type ReadSelection, readSelection } from "@/features/reader";

const SETTLE_MS = 350;

/** Reports text the reader selects: on release with a mouse, and once the
 *  handles stop moving on a phone. True while the selection is still changing. */
export function useBrowserSelection(root: RefObject<HTMLElement | null>, onRead: (read: ReadSelection) => void) {
  const [selecting, setSelecting] = useState(false);
  const report = useRef(onRead);
  useEffect(() => {
    report.current = onRead;
  }, [onRead]);

  useEffect(() => {
    let mouseDown = false;
    let mouseReleased = false;
    let changed = false;
    let timer: ReturnType<typeof setTimeout>;

    const read = () => {
      if (!changed) return;
      changed = false;
      setSelecting(false);
      if (root.current) report.current(readSelection(root.current, getSelection()));
    };
    const readIn = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(read, ms);
    };
    const onSelectionChange = () => {
      const selection = getSelection();
      const inText = selection && !selection.isCollapsed && root.current?.contains(selection.anchorNode);
      changed = Boolean(inText);
      // Chrome reports the end of a drag after the release, when nothing is changing any more.
      if (!mouseReleased || !changed) setSelecting(changed);
      if (!mouseDown) readIn(mouseReleased ? 0 : SETTLE_MS);
    };
    const onPointerDown = (event: PointerEvent) => {
      mouseDown = event.pointerType === "mouse";
      mouseReleased = false;
      root.current?.setAttribute("data-dragging", "");
    };
    const onKeyDown = () => {
      mouseReleased = false;
    };
    const onPointerEnd = () => {
      root.current?.removeAttribute("data-dragging");
      mouseReleased = mouseDown;
      mouseDown = false;
      // The click that follows must still find the text selected, so it is not taken for a tap on a word.
      readIn(0);
    };

    // Chrome ends a triple click at the nearest furigana, so the paragraph is taken by hand.
    const onClick = (event: MouseEvent) => {
      const paragraph = event.detail === 3 && (event.target as Element).closest("[data-paragraph]");
      if (paragraph && root.current?.contains(paragraph)) getSelection()?.selectAllChildren(paragraph);
    };

    document.addEventListener("click", onClick);
    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerEnd);
    document.addEventListener("pointercancel", onPointerEnd);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick);
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerEnd);
      document.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [root]);

  return selecting;
}
