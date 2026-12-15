import type { DictionaryEntry } from "@/features/reader";
import type { ReadingPosition } from "../types";
import { glossOf } from "./dictionary-entry";

export type MineRequest = {
  itemId: string;
  ambiguous: boolean;
  word: string;
  reading: string;
  gloss: string;
  sentence: string;
  source: { kind: "epub"; title: string; url: string; position: string | null };
};

type MineContext = {
  entry: DictionaryEntry;
  sentence: string;
  book: { id: string; title: string };
  position: ReadingPosition;
  origin: string;
};

export function mineRequest({ entry, sentence, book, position, origin }: MineContext): MineRequest {
  return {
    itemId: entry.id,
    ambiguous: false,
    word: entry.lemma,
    reading: entry.kana,
    gloss: glossOf(entry.glosses),
    sentence,
    source: {
      kind: "epub",
      title: book.title,
      url: `${origin}/reader/${book.id}`,
      position: `chapter ${position.chapter + 1}, paragraph ${position.paragraph + 1}`,
    },
  };
}
