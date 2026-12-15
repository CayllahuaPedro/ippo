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
