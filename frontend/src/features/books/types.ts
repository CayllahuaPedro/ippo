export type BookFormat = "epub" | "txt";

export type ParsedChapter = {
  title: string;
  paragraphs: string[];
};

export type ParsedBook = {
  title: string;
  author: string | null;
  format: BookFormat;
  cover: Blob | null;
  chapters: ParsedChapter[];
};

export type ReadingPosition = {
  chapter: number;
  paragraph: number;
};

export type StoredCover = {
  type: string;
  bytes: ArrayBuffer;
};

export type Book = {
  id: string;
  title: string;
  author: string | null;
  format: BookFormat;
  cover: StoredCover | null;
  chapterTitles: string[];
  /** Characters per chapter, so progress can be measured without loading text. */
  chapterLengths: number[];
  addedAt: number;
  lastOpenedAt: number | null;
  position: ReadingPosition;
  /** Share of the book's characters read, 0 to 1. */
  progress: number;
};

export type StoredChapter = ParsedChapter & {
  bookId: string;
  index: number;
};

export type MineState = "checking" | "idle" | "saving" | "mined" | "signed-out" | "failed";
