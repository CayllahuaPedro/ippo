export interface DictSense {
  pos: string[];
  gloss: string[];
}

export interface DictEntry {
  id: string;
  kanji: string[];
  kana: string[];
  forms: string[];
  common: boolean;
  senses: DictSense[];
}

/** A JMnedict entry: a proper name, kept apart from JMdict's words. */
export interface NameEntry {
  id: string;
  kanji: string[];
  kana: string[];
  /** Looked up by kanji form; a kana-only name by its kana. */
  forms: string[];
  /** JMnedict name types, such as surname, place or fem. */
  types: string[];
  gloss: string[];
}

export type PitchMap = Record<string, number>;

export type PosTagMap = Record<string, string>;
