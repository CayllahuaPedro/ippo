export type Split = { before: string; match: string; after: string };

export function splitAround(sentence: string, word: string): Split {
  const at = word ? sentence.indexOf(word) : -1;
  if (at < 0) return { before: sentence, match: "", after: "" };
  return {
    before: sentence.slice(0, at),
    match: word,
    after: sentence.slice(at + word.length),
  };
}
