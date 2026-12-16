"use client";

import { useContext, useEffect, useState } from "react";
import type { Segment } from "@/features/reader";
import { rubyFor } from "../model/furigana";
import { FuriganaContext } from "../model/furigana-context";

/** Plain text until the readings are ready, so nothing waits on the tokenizer.
 *  `settled` holds back text still streaming in, which would re-tokenize on every chunk. */
export function useRuby(text: string, settled = true): Segment[] {
  const annotate = useContext(FuriganaContext);
  const [ruby, setRuby] = useState<{ text: string; segments: Segment[] } | null>(null);

  useEffect(() => {
    if (!annotate || !settled) return;
    let live = true;
    void rubyFor(text, annotate).then((segments) => {
      if (live) setRuby({ text, segments });
    });
    return () => {
      live = false;
    };
  }, [annotate, settled, text]);

  return ruby?.text === text ? ruby.segments : [{ base: text }];
}
