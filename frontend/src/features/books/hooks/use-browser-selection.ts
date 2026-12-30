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
      setSelecting(changed);
      if (!mouseDown) readIn(SETTLE_MS);
    };
    const onPointerDown = (event: PointerEvent) => {
      mouseDown = event.pointerType === "mouse";
    };
    const onPointerEnd = () => {
      mouseDown = false;
      // The click that follows must still find the text selected, so it is not taken for a tap on a word.
      readIn(0);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("pointerup", onPointerEnd);
    document.addEventListener("pointercancel", onPointerEnd);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onSelectionChange);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerEnd);
      document.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [root]);

  return selecting;
}
