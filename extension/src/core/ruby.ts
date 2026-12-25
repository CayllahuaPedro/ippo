import type { RenderToken } from './annotate';
import { katakanaToHiragana } from './kana';

/** One run of text; with a reading it renders as ruby. */
export interface RubySegment {
  base: string;
  reading?: string;
}

const KANJI = /[㐀-鿿豈-﫿々〆ヶ]/;

function sharedEdge(a: string, b: string, fromEnd: boolean): number {
  let length = 0;
  while (length < a.length && length < b.length) {
    const i = fromEnd ? a.length - 1 - length : length;
    const j = fromEnd ? b.length - 1 - length : length;
    if (KANJI.test(a[i]) || katakanaToHiragana(a[i]) !== b[j]) break;
    length++;
  }
  return length;
}

/** Puts the reading over the kanji only, leaving okurigana bare. */
export function rubySegments(surface: string, reading: string | null | undefined): RubySegment[] {
  if (!reading || !KANJI.test(surface)) return [{ base: surface }];

  const prefix = sharedEdge(surface, reading, false);
  const suffix = sharedEdge(surface.slice(prefix), reading.slice(prefix), true);
  const core = surface.slice(prefix, surface.length - suffix);
  const coreReading = reading.slice(prefix, reading.length - suffix);
  if (!core || !coreReading || /[぀-ゟ゠-ヿ]/.test(core)) {
    return [{ base: surface, reading }];
  }

  return [
    ...(prefix > 0 ? [{ base: surface.slice(0, prefix) }] : []),
    { base: core, reading: coreReading },
    ...(suffix > 0 ? [{ base: surface.slice(surface.length - suffix) }] : []),
  ];
}

/** An analysed sentence as furigana to store on a card, bare runs joined. */
export function sentenceRuby(tokens: readonly Pick<RenderToken, 'surface' | 'ruby'>[]): RubySegment[] {
  const segments: RubySegment[] = [];
  for (const segment of tokens.flatMap((token) => rubySegments(token.surface, token.ruby))) {
    const previous = segments.at(-1);
    if (previous && !previous.reading && !segment.reading) previous.base += segment.base;
    else segments.push(segment);
  }
  return segments;
}
