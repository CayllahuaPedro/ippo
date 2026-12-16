import { useEffect, useState } from "react";

/** Whether an element has scrolled up behind the sticky bars, given their
 *  combined height. A callback ref, so it works for elements that mount late. */
export function useScrolledPast<T extends Element>(stickyHeight: number) {
  const [node, setNode] = useState<T | null>(null);
  const [past, setPast] = useState(false);

  useEffect(() => {
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPast(!entry.isIntersecting && entry.boundingClientRect.top < stickyHeight),
      { rootMargin: `-${stickyHeight}px 0px 0px 0px` },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node, stickyHeight]);

  return [setNode, past] as const;
}
