import type { RenderToken } from "ippo-extension/core/annotate";
import type { BookNames } from "ippo-extension/core/properNames";
import { useEffect, useRef, useState } from "react";
import { type JpEngine, loadJpEngine } from "../model/jp-engine";
import type { AnalysisStatus } from "../model/reader-loader";

export type { AnalysisStatus };

const BATCH = 6;

function readingOrder(count: number, start: number): number[] {
  const from = Math.min(Math.max(start, 0), Math.max(count - 1, 0));
  return [...Array.from({ length: count - from }, (_, i) => from + i), ...Array.from({ length: from }, (_, i) => i)];
}

/** Tokenises a chapter paragraph by paragraph, from the reader's position on,
 *  publishing results in small batches so the text fills in as it goes. */
export function useChapterAnalysis(
  texts: string[] | null,
  startParagraph: number,
  names: BookNames = {},
  load: () => Promise<JpEngine> = loadJpEngine,
) {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [tokens, setTokens] = useState<(RenderToken[] | null)[]>([]);
  // The start only orders the work; moving it must not restart the analysis.
  const start = useRef(startParagraph);
  start.current = startParagraph;
  const bookNames = useRef(names);
  bookNames.current = names;

  useEffect(() => {
    if (!texts) {
      setStatus("idle");
      setTokens([]);
      return;
    }
    let live = true;
    const results: (RenderToken[] | null)[] = texts.map(() => null);
    setTokens(results.slice());
    setStatus("loading");

    (async () => {
      const engine = await load();
      if (!live) return;
      setStatus("analysing");
      let pending = 0;
      for (const index of readingOrder(texts.length, start.current)) {
        results[index] = await engine.analyze(texts[index], bookNames.current);
        if (!live) return;
        if (++pending === BATCH) {
          pending = 0;
          setTokens(results.slice());
        }
      }
      setTokens(results.slice());
      setStatus("ready");
    })().catch((error: unknown) => {
      console.error("[ippo] could not analyse this chapter", error);
      if (live) setStatus("failed");
    });

    return () => {
      live = false;
    };
  }, [texts, load]);

  return { status, tokens };
}
