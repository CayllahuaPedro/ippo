import { describe, expect, it } from "vitest";
import type { Book } from "../types";
import { bookBadge, shelfOf } from "./shelf";

const book = (id: string, patch: Partial<Book> = {}): Book => ({
  id,
  title: id,
  author: null,
  format: "txt",
  cover: null,
  chapterTitles: ["一"],
  chapterLengths: [10],
  addedAt: 0,
  lastOpenedAt: null,
  position: { chapter: 0, paragraph: 0 },
  progress: 0,
  ...patch,
});

describe("shelfOf", () => {
  it("offers the most recently opened unfinished book to continue", () => {
    const shelf = shelfOf([
      book("old", { lastOpenedAt: 10, progress: 0.2 }),
      book("recent", { lastOpenedAt: 30, progress: 0.5 }),
      book("new", { addedAt: 50 }),
    ]);
    expect(shelf.current?.id).toBe("recent");
  });

  it("skips finished books when picking what to continue", () => {
    const shelf = shelfOf([
      book("done", { lastOpenedAt: 30, progress: 1 }),
      book("half", { lastOpenedAt: 10, progress: 0.5 }),
    ]);
    expect(shelf.current?.id).toBe("half");
  });

  it("has nothing to continue until a book is opened", () => {
    expect(shelfOf([book("a"), book("b")]).current).toBeNull();
  });

  it("orders the shelf by the latest activity, opening or adding", () => {
    const shelf = shelfOf([
      book("opened-long-ago", { addedAt: 1, lastOpenedAt: 5 }),
      book("added-last", { addedAt: 40 }),
      book("opened-recently", { addedAt: 2, lastOpenedAt: 30 }),
    ]);
    expect(shelf.books.map((b) => b.id)).toEqual(["added-last", "opened-recently", "opened-long-ago"]);
  });
});

describe("bookBadge", () => {
  it("marks a book never opened as new", () => {
    expect(bookBadge(book("a"))).toEqual({ kind: "new" });
  });

  it("marks a book read to the end as finished", () => {
    expect(bookBadge(book("a", { lastOpenedAt: 1, progress: 0.995 }))).toEqual({ kind: "finished" });
  });

  it("shows how far an opened book has been read", () => {
    expect(bookBadge(book("a", { lastOpenedAt: 1, progress: 0.42 }))).toEqual({
      kind: "progress",
      progress: 0.42,
    });
  });
});
