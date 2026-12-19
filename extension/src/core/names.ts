import type { NameEntry } from './types';

/** A name on the wire: [id, kanji, kana, types, gloss]. Tuples keep names.min.json small. */
export type NameRow = [string, string[], string[], string[], string[]];

export const packName = ({ id, kanji, kana, types, gloss }: NameEntry): NameRow => [id, kanji, kana, types, gloss];

export const unpackName = ([id, kanji, kana, types, gloss]: NameRow): NameEntry => ({
  id,
  kanji,
  kana,
  forms: kanji.length > 0 ? kanji : kana,
  types,
  gloss,
});
