import type { Forecast } from "@/lib/types";

/** The reader's own vocabulary: how a passage is shaped and how a word
 *  sits against the learner model. */

export type FuriganaMode = "hover" | "always" | "off";

export type ReaderMode = "learn" | "book" | "dense";

/** Body size of the Japanese text in the learn layout on a wide screen, in px. */
export type TextSize = 16 | 18 | 20 | 23 | 26 | 30;

export type ReaderFont = "gothic" | "mincho" | "rounded" | "textbook";

/** How a word sits against the learner model, which is what marks it. */
export type WordState = "unknown" | "learning" | "known" | "selected";

/** One run of text inside a token. `reading` present means it renders as ruby. */
export type Segment = {
  base: string;
  reading?: string;
};

/** What a dictionary needs to look a word up: the form in the text, its
 *  dictionary form and the tokenizer's katakana reading. */
export type WordQuery = {
  surface: string;
  basicForm: string;
  reading?: string;
  parts?: { surface: string; basicForm: string; reading?: string }[];
};

export type Token = {
  id: string;
  segments: Segment[];
  state?: WordState;
  /** Key into the dictionary; absent for particles and punctuation. */
  entryId?: string;
  /** Items of the content words inside an expression, e.g. 雨 and 降る in 雨が降る. */
  partEntryIds?: string[];
  /** Present for words analysed from real text rather than fixtures. */
  word?: WordQuery;
  /** A proper name: clickable for its reading, but never an SRS item or an unknown word. */
  name?: true;
  /** Character offset of the token in its paragraph. */
  start?: number;
};

export type Paragraph = {
  id: string;
  tokens: Token[];
  /** Not analysed yet: shown as text, marked as waiting for the dictionary. */
  pending?: boolean;
  /** One run of text, not split into words. */
  plain?: boolean;
};

export type Passage = {
  id: string;
  title: string;
  japaneseTitle: string;
  kicker: string;
  /** Absolute difficulty of the text, kept apart from the personal forecast. */
  textLevel: string;
  /** Expected personal comprehension; `null` when the model abstains. */
  forecast: Forecast | null;
  page: number;
  pageCount: number;
  unknownOnPage: number;
  paragraphs: Paragraph[];
};

export type DictionaryEntry = {
  id: string;
  lemma: string;
  kana: string;
  /** Mora after which the pitch drops, 0 for heiban; null when unknown or for an expression. */
  accent: number | null;
  /** Null for an expression: a phrase has no accent of its own, each part keeps its own. */
  pitchLabel: string | null;
  glosses: string[];
  state: WordState;
  frequencyRank: number | null;
  /** Surface form in the text → dictionary form, one step per hop. */
  derivation: string[];
  kanji: KanjiBreakdown | null;
  parts?: EntryPart[];
  /** Set for a proper name, with its kinds such as "surname" or "place". */
  name?: { kinds: string[] };
};

/** A content word inside an expression or compound, listed under it. */
export type EntryPart = {
  id: string;
  lemma: string;
  kana: string;
  gloss: string;
  /** Present only when the pitch dictionary knows the part. */
  accent?: number;
  pitchLabel?: string;
};

export type KanjiBreakdown = {
  character: string;
  components: { glyph: string; meaning: string }[];
  readings: string;
};
