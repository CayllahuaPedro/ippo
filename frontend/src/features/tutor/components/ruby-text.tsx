"use client";

import { useRuby } from "../hooks/use-ruby";

/** Shows readings the way the reader does: how and when is the host's
 *  `data-furi` setting, not this component's. */
export function RubyText({ text, settled }: { text: string; settled?: boolean }) {
  const segments = useRuby(text, settled);
  return segments.map((segment, index) =>
    segment.reading ? (
      <ruby key={index}>
        {segment.base}
        <rt>{segment.reading}</rt>
      </ruby>
    ) : (
      <span key={index}>{segment.base}</span>
    ),
  );
}
