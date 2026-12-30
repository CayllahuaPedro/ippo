import type { Paragraph, Token } from "../types";

/** Character offsets within one paragraph; `end` is exclusive. */
export type TextRange = { paragraph: string; start: number; end: number };

export type ResolvedSelection = {
  /** Grown to whole words. */
  text: string;
  /** Exactly what was selected. */
  raw: string;
  rawStart: number;
  range: TextRange;
  /** The words inside, or none while the paragraph has not been split into words. */
  tokens: Token[];
  tooLong: boolean;
};

export const MAX_SELECTION = 300;

export const tokenText = (token: Token) => token.segments.map((segment) => segment.base).join("");

export function placedTokens(paragraph: Paragraph): { token: Token; start: number; end: number }[] {
  let end = 0;
  return paragraph.tokens.map((token) => {
    const start = end;
    end += tokenText(token).length;
    return { token, start, end };
  });
}

export function resolveSelection(paragraph: Paragraph, { start, end }: TextRange): ResolvedSelection {
  const full = paragraph.tokens.map(tokenText).join("");
  const selected = full.slice(start, end);
  const from = start + selected.length - selected.trimStart().length;
  const to = Math.max(from, start + selected.trimEnd().length);

  const inside = paragraph.plain
    ? []
    : placedTokens(paragraph).filter((placed) => placed.start < to && placed.end > from);
  const range = {
    paragraph: paragraph.id,
    start: inside[0]?.start ?? from,
    end: inside.at(-1)?.end ?? to,
  };

  return {
    text: full.slice(range.start, range.end),
    raw: full.slice(from, to),
    rawStart: from,
    range,
    tokens: inside.map((placed) => placed.token),
    tooLong: range.end - range.start > MAX_SELECTION,
  };
}
