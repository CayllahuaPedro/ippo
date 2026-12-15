import { type RefObject, useEffect, useRef } from "react";

const SAVE_DELAY = 700;
/** Clears the sticky header so the restored paragraph is not hidden under it. */
const TOP_OFFSET = 96;

function paragraphsIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>("[data-paragraph]"));
}

/** Scrolls back to where the reader left off, then reports the first
 *  paragraph on screen as they read. */
export function useReadingPosition(
  container: RefObject<HTMLElement | null>,
  chapterKey: string | null,
  startParagraph: number,
  onChange: (paragraph: number) => void,
) {
  const restored = useRef<string | null>(null);
  const report = useRef(onChange);
  report.current = onChange;

  useEffect(() => {
    const root = container.current;
    if (!root || !chapterKey || restored.current === chapterKey) return;
    const target = startParagraph > 0 ? paragraphsIn(root)[startParagraph] : undefined;
    window.scrollTo({ top: target ? target.getBoundingClientRect().top + window.scrollY - TOP_OFFSET : 0 });
    restored.current = chapterKey;
  }, [container, chapterKey, startParagraph]);

  useEffect(() => {
    if (!chapterKey) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const root = container.current;
        if (!root || restored.current !== chapterKey) return;
        const index = paragraphsIn(root).findIndex((p) => p.getBoundingClientRect().bottom > TOP_OFFSET);
        if (index !== -1) report.current(index);
      }, SAVE_DELAY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [container, chapterKey]);
}
