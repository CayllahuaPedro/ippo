import { type RefObject, useLayoutEffect, useState } from "react";
import { lastLineBox, popupPosition } from "@/features/reader";

function browserSelection(reading: HTMLElement): Range[] {
  const selection = getSelection();
  return selection?.rangeCount && reading.contains(selection.anchorNode) ? [selection.getRangeAt(0)] : [];
}

/** Keeps the panel under the marked text as the page reflows around it. */
export function usePanelPosition(
  pane: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  placedFor: unknown,
) {
  const [position, setPosition] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    const reading = pane.current;
    if (!placedFor || !reading) return;
    const place = () => {
      const words = [...reading.querySelectorAll('[data-paragraph] [data-state="selected"]')];
      // Text too long, or not split into words, has no marked elements.
      const marked = words.length > 0 ? words : browserSelection(reading);
      const box = lastLineBox(marked.flatMap((part) => [...part.getClientRects()]));
      if (!box) return;
      const next = popupPosition(box, reading.getBoundingClientRect(), panel.current?.offsetWidth);
      setPosition((now) => (now.left === next.left && now.top === next.top ? now : next));
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(reading);
    return () => observer.disconnect();
  }, [pane, panel, placedFor]);

  return position;
}
