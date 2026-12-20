import { MAX_COMPOUND_TOKENS } from './compounds';
import { hasKanji, hiraganaToKatakana } from './kana';
import type { JpToken } from './tokenizer';

export const PROPER_NOUN = '固有名詞';
const ITERATION_MARK = '々';

export interface NameCandidate {
  form: string;
  /** The tokenizer's reading of the whole run, in katakana, to pick between a name's readings. */
  reading?: string;
}

const isNamePiece = (t: JpToken): boolean =>
  t.pos === '名詞' || t.pos === '接頭詞' || t.surface === ITERATION_MARK;

const formOf = (window: JpToken[]): string => window.map((t) => t.surface).join('');

function readingOf(window: JpToken[]): string | undefined {
  const readings = window.map((t) => (t.surface === ITERATION_MARK ? undefined : t.reading));
  return readings.every((r) => r !== undefined) ? readings.join('') : undefined;
}

/**
 * Windows of 2 to MAX_COMPOUND_TOKENS name pieces starting at `start` that hold
 * a token the tokenizer tagged as a proper noun, longest first. The tokenizer
 * splits names it doesn't know (斧乃木 → 斧 + 乃木), but usually tags one piece.
 */
function windowsAt(tokens: JpToken[], start: number): JpToken[][] {
  let end = start;
  while (end < tokens.length && end - start < MAX_COMPOUND_TOKENS && isNamePiece(tokens[end])) end++;
  const windows: JpToken[][] = [];
  for (let len = end - start; len >= 2; len--) {
    const window = tokens.slice(start, start + len);
    if (window.some((t) => t.posDetail === PROPER_NOUN) && hasKanji(formOf(window))) windows.push(window);
  }
  return windows;
}

export function nameCandidates(tokens: JpToken[]): NameCandidate[] {
  const seen = new Map<string, NameCandidate>();
  for (let start = 0; start < tokens.length; start++) {
    for (const window of windowsAt(tokens, start)) {
      const form = formOf(window);
      if (!seen.has(form)) {
        const reading = readingOf(window);
        seen.set(form, { form, ...(reading && { reading }) });
      }
    }
  }
  return [...seen.values()];
}

/** A book's ruby: base text → its reading in hiragana. */
export type BookNames = Record<string, string>;

/**
 * Reads `form` as one ruby base of the book or a run of adjacent ones, since a
 * book usually puts surname and given name in separate <ruby> (斧乃木 + 余接).
 * Longer bases are tried first at each position.
 */
export function bookNameReading(form: string, names: BookNames): string | undefined {
  const bases = Object.keys(names)
    .filter((base) => base && form.includes(base))
    .toSorted((a, b) => b.length - a.length);
  const readFrom = (start: number): string | undefined => {
    if (start === form.length) return '';
    for (const base of bases) {
      if (!form.startsWith(base, start)) continue;
      const rest = readFrom(start + base.length);
      if (rest !== undefined) return names[base] + rest;
    }
    return undefined;
  };
  return form ? readFrom(0) : undefined;
}

/** Joins each run `found` names into one proper-noun token read as the name dictionary reads it. */
export function mergeNames(tokens: JpToken[], found: Record<string, string>): JpToken[] {
  const result: JpToken[] = [];
  let i = 0;
  while (i < tokens.length) {
    const window = windowsAt(tokens, i).find((w) => Object.hasOwn(found, formOf(w)));
    if (!window) {
      result.push(tokens[i]);
      i++;
      continue;
    }
    const surface = formOf(window);
    result.push({
      surface,
      basicForm: surface,
      reading: hiraganaToKatakana(found[surface]),
      pos: '名詞',
      posDetail: PROPER_NOUN,
    });
    i += window.length;
  }
  return result;
}
