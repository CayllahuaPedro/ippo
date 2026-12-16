import { createContext } from "react";
import type { Segment } from "@/features/reader";

/** Turns a run of Japanese into ruby segments. The tutor does not own a
 *  tokenizer; whoever hosts it supplies one. */
export type Annotate = (japanese: string) => Promise<Segment[]>;

export const FuriganaContext = createContext<Annotate | null>(null);

type Run = { text: string; japanese: boolean };

const JAPANESE = /[　-ヿ㐀-鿿豈-﫿＀-￯]+/g;
const KANJI = /[㐀-鿿豈-﫿々〆ヶ]/;

export function japaneseRuns(text: string): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const match of text.matchAll(JAPANESE)) {
    if (match.index > at) runs.push({ text: text.slice(at, match.index), japanese: false });
    runs.push({ text: match[0], japanese: true });
    at = match.index + match[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at), japanese: false });
  return runs;
}

async function annotateRun(run: Run, annotate: Annotate): Promise<Segment[]> {
  if (!run.japanese || !KANJI.test(run.text)) return [{ base: run.text }];
  try {
    const segments = await annotate(run.text);
    const intact = segments.map((segment) => segment.base).join("") === run.text;
    return intact ? segments : [{ base: run.text }];
  } catch {
    return [{ base: run.text }];
  }
}

export async function rubyFor(text: string, annotate: Annotate): Promise<Segment[]> {
  const annotated = await Promise.all(japaneseRuns(text).map((run) => annotateRun(run, annotate)));
  return annotated.flat();
}
