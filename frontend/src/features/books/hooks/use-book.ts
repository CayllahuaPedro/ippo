import { useCallback, useEffect, useState } from "react";
import { withBookNames } from "../model/book-names";
import { type Library, sharedLibrary } from "../model/library-store";
import { readingProgress } from "../model/progress";
import type { Book, StoredChapter } from "../types";

export type BookStatus = "loading" | "ready" | "missing" | "failed";

export function useBook(bookId: string, open: () => Promise<Library> = sharedLibrary) {
  const [status, setStatus] = useState<BookStatus>("loading");
  const [book, setBook] = useState<Book | null>(null);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [startParagraph, setStartParagraph] = useState(0);
  const [chapter, setChapter] = useState<StoredChapter | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const library = await open();
      const found = await library.get(bookId);
      if (!live) return;
      if (!found) return setStatus("missing");
      await library.markOpened(bookId);
      const named = await withBookNames(library, found);
      if (!live) return;
      setBook(named);
      setChapterIndex(Math.min(found.position.chapter, found.chapterTitles.length - 1));
      setStartParagraph(found.position.paragraph);
      setStatus("ready");
    })().catch((error: unknown) => {
      console.error("[ippo] could not open the book", error);
      if (live) setStatus("failed");
    });
    return () => {
      live = false;
    };
  }, [bookId, open]);

  useEffect(() => {
    if (!book) return;
    let live = true;
    setChapter(null);
    open()
      .then((library) => library.chapter(book.id, chapterIndex))
      .then((loaded) => {
        if (live) setChapter(loaded);
      })
      .catch((error: unknown) => {
        console.error("[ippo] could not load the chapter", error);
        if (live) setStatus("failed");
      });
    return () => {
      live = false;
    };
  }, [book, chapterIndex, open]);

  const savePosition = useCallback(
    async (paragraph: number) => {
      if (!book || !chapter || chapter.index !== chapterIndex) return;
      const charsIntoChapter = chapter.paragraphs.slice(0, paragraph).reduce((sum, p) => sum + p.length, 0);
      const progress = readingProgress(book.chapterLengths, { chapter: chapterIndex, charsIntoChapter });
      await (await open()).savePosition(book.id, { chapter: chapterIndex, paragraph }, progress);
    },
    [book, chapter, chapterIndex, open],
  );

  const goToChapter = useCallback(
    (index: number) => {
      if (!book || index < 0 || index >= book.chapterTitles.length) return;
      setStartParagraph(0);
      setChapterIndex(index);
      const progress = readingProgress(book.chapterLengths, { chapter: index, charsIntoChapter: 0 });
      void open().then((library) => library.savePosition(book.id, { chapter: index, paragraph: 0 }, progress));
    },
    [book, open],
  );

  return { status, book, chapter, chapterIndex, startParagraph, savePosition, goToChapter };
}
