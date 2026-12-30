import type { TokenPick } from "@/features/reader";
import { paragraphIndexOf } from "./paragraphs";

const MAX_SENTENCE = 300;
const TERMINATOR = /[。！？!?\n]/;
const CLOSER = /[」』）)】〕"]/;

const endsAt = (text: string, index: number) =>
  TERMINATOR.test(text[index]) && !CLOSER.test(text[index + 1] ?? "");

export function sentenceAt(text: string, offset: number, length: number): string {
  let start = offset;
  while (start > 0 && !endsAt(text, start - 1)) start--;
  let end = offset + length;
  while (end < text.length && !endsAt(text, end - 1)) end++;

  if (end - start > MAX_SENTENCE) {
    start = Math.min(Math.max(start, offset - MAX_SENTENCE / 2), end - MAX_SENTENCE);
    end = start + MAX_SENTENCE;
  }
  return text.slice(start, end).trim();
}

/** The sentence a tapped token sits in, as mining and the tutor both see it. */
export function sentenceOfPick(pick: Pick<TokenPick, "key" | "token">, paragraphs: string[]): string {
  const text = paragraphs[paragraphIndexOf(pick.key) ?? 0] ?? "";
  const surface = pick.token.word?.surface ?? pick.token.segments.map((segment) => segment.base).join("");
  return sentenceAt(text, pick.token.start ?? Math.max(0, text.indexOf(surface)), surface.length);
}
