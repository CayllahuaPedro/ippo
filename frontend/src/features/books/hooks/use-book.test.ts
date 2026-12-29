import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../model/library-store";
import type { ParsedBook } from "../types";
import { useBook } from "./use-book";

const parsed: ParsedBook = {
  title: "本",
  author: null,
  format: "txt",
  cover: null,
  names: {},
  chapters: [
    { title: "一", paragraphs: ["ああ", "いい"] },
    { title: "二", paragraphs: ["うう", "ええ"] },
  ],
};

async function setup() {
  const library = await openLibrary({ factory: new IDBFactory() });
  const book = await library.add(parsed, new ArrayBuffer(1));
  const open = () => Promise.resolve(library);
  return { library, book, open };
}

describe("useBook", () => {
  it("opens the book at the first chapter and marks it opened", async () => {
    const { library, book, open } = await setup();
    const { result } = renderHook(() => useBook(book.id, open));
    await waitFor(() => expect(result.current.chapter?.title).toBe("一"));
    expect((await library.get(book.id))?.lastOpenedAt).not.toBeNull();
  });

  it("restores the saved position", async () => {
    const { library, book, open } = await setup();
    await library.savePosition(book.id, { chapter: 1, paragraph: 1 }, 0.75);
    const { result } = renderHook(() => useBook(book.id, open));
    await waitFor(() => expect(result.current.chapter?.title).toBe("二"));
    expect(result.current.startParagraph).toBe(1);
  });

  it("saves the paragraph being read with the progress through the book", async () => {
    const { library, book, open } = await setup();
    const { result } = renderHook(() => useBook(book.id, open));
    await waitFor(() => expect(result.current.chapter).not.toBeNull());
    act(() => result.current.goToChapter(1));
    await waitFor(() => expect(result.current.chapter?.title).toBe("二"));
    await act(() => result.current.savePosition(1));
    expect(await library.get(book.id)).toMatchObject({ position: { chapter: 1, paragraph: 1 }, progress: 0.75 });
  });

  it("opens a book imported before names were kept with the names in its file", async () => {
    const zip = new JSZip();
    zip.file("META-INF/container.xml", '<container><rootfiles><rootfile full-path="b.opf"/></rootfiles></container>');
    zip.file("b.opf", '<package><manifest><item id="c" href="c.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c"/></spine></package>');
    zip.file("c.xhtml", '<html xmlns="http://www.w3.org/1999/xhtml"><body><p><ruby>余接<rt>よつぎ</rt></ruby></p></body></html>');
    const { library, open } = await setup();
    const { names: _, ...old } = parsed;
    const file = await zip.generateAsync({ type: "arraybuffer" });
    const book = await library.add({ ...old, format: "epub" } as ParsedBook, file);
    const { result } = renderHook(() => useBook(book.id, open));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.book?.names).toEqual({ 余接: "よつぎ" });
  });

  it("reports a book that is not on this device", async () => {
    const { open } = await setup();
    const { result } = renderHook(() => useBook("gone", open));
    await waitFor(() => expect(result.current.status).toBe("missing"));
  });
});
