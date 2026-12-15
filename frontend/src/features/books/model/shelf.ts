import type { Book } from "../types";

const FINISHED_AT = 0.99;

export type BookBadge = { kind: "new" } | { kind: "finished" } | { kind: "progress"; progress: number };

export type Shelf = {
  /** The book to offer under "Continue reading", if any has been started. */
  current: Book | null;
  books: Book[];
};

const isFinished = (book: Book) => book.progress >= FINISHED_AT;
const recency = (book: Book) => Math.max(book.addedAt, book.lastOpenedAt ?? 0);

export function shelfOf(books: Book[]): Shelf {
  const current = books
    .filter((book) => book.lastOpenedAt !== null && !isFinished(book))
    .reduce<Book | null>(
      (best, book) => (best && (best.lastOpenedAt ?? 0) >= (book.lastOpenedAt ?? 0) ? best : book),
      null,
    );
  return { current, books: books.toSorted((a, b) => recency(b) - recency(a)) };
}

export function bookBadge(book: Book): BookBadge {
  if (book.lastOpenedAt === null) return { kind: "new" };
  if (isFinished(book)) return { kind: "finished" };
  return { kind: "progress", progress: book.progress };
}
