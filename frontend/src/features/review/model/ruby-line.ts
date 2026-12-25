import type { Segment } from "@/features/reader";

export type RubyRun = { marked: boolean; segments: Segment[] };

/** Cuts bare text at the edges of the word; a run under one reading can't be cut, so it goes whole. */
function cut(segment: Segment, at: number, from: number, to: number): { segment: Segment; marked: boolean }[] {
  const end = at + segment.base.length;
  if (end <= from || at >= to) return [{ segment, marked: false }];
  if (segment.reading) return [{ segment, marked: true }];
  const piece = (start: number, stop: number, marked: boolean) =>
    stop > start ? [{ segment: { base: segment.base.slice(start - at, stop - at) }, marked }] : [];
  const start = Math.max(at, from);
  const stop = Math.min(end, to);
  return [...piece(at, start, false), ...piece(start, stop, true), ...piece(stop, end, false)];
}

/** The sentence's furigana grouped into what is the card's word and what is not. */
export function rubyRuns(segments: readonly Segment[], word: string): RubyRun[] {
  const from = word ? segments.map((s) => s.base).join("").indexOf(word) : -1;
  const to = from < 0 ? -1 : from + word.length;
  const runs: RubyRun[] = [];
  let at = 0;
  for (const segment of segments) {
    for (const { segment: piece, marked } of cut(segment, at, from, to)) {
      const run = runs.at(-1);
      if (run?.marked === marked) run.segments.push(piece);
      else runs.push({ marked, segments: [piece] });
    }
    at += segment.base.length;
  }
  return runs;
}
