import { MAX_COMPOUND_TOKENS } from './compounds';
import { hiraganaToKatakana } from './kana';
import type { JpToken } from './tokenizer';
import type { DictEntry } from './types';

export const EXPRESSION_POS = '連語';

const MIN_EXPRESSION_TOKENS = 2;

export const isExpressionEntry = (entry: DictEntry): boolean =>
  entry.senses.some((s) => s.pos.includes('exp') && !s.pos.includes('prt'));

const isQualifyingWindow = (window: JpToken[]): boolean =>
  window.some((t) => t.pos !== '名詞' && t.pos !== '接頭詞') && window.some((t) => t.pos !== '助詞');

function expressionKey(window: JpToken[]): string {
  const last = window[window.length - 1];
  return window
    .slice(0, -1)
    .map((t) => t.surface)
    .concat(last.basicForm)
    .join('');
}

function windowsAt(tokens: JpToken[], start: number): JpToken[][] {
  const maxLen = Math.min(MAX_COMPOUND_TOKENS, tokens.length - start);
  const windows: JpToken[][] = [];
  for (let len = maxLen; len >= MIN_EXPRESSION_TOKENS; len--) {
    const window = tokens.slice(start, start + len);
    if (isQualifyingWindow(window)) windows.push(window);
  }
  return windows;
}

export function expressionCandidates(tokens: JpToken[]): string[] {
  const seen = new Set<string>();
  for (let start = 0; start < tokens.length; start++) {
    for (const window of windowsAt(tokens, start)) seen.add(expressionKey(window));
  }
  return [...seen];
}

function toExpression(window: JpToken[], dictReading: string): JpToken {
  const readings = window.map((t) => t.reading);
  return {
    surface: window.map((t) => t.surface).join(''),
    basicForm: expressionKey(window),
    reading: readings.every((r) => r !== undefined) ? readings.join('') : hiraganaToKatakana(dictReading),
    pos: EXPRESSION_POS,
    posDetail: '*',
    parts: window.map((t) => ({ surface: t.surface, basicForm: t.basicForm, reading: t.reading })),
    partTokens: window,
  };
}

export function mergeExpressions(tokens: JpToken[], found: Record<string, string>): JpToken[] {
  const result: JpToken[] = [];
  let i = 0;
  while (i < tokens.length) {
    const window = windowsAt(tokens, i).find((w) => Object.hasOwn(found, expressionKey(w)));
    if (window) {
      result.push(toExpression(window, found[expressionKey(window)]));
      i += window.length;
    } else {
      result.push(tokens[i]);
      i++;
    }
  }
  return result;
}
