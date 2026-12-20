import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import type { ParsedBook } from "../types";
import { type Library, openLibrary } from "./library-store";

const parsed = (title: string): ParsedBook => ({
  title,
  author: "作者",
  format: "epub",
  cover: null,
  names: {},
  chapters: [
    { title: "一", paragraphs: ["あいう", "えお"] },
    { title: "二", paragraphs: ["かきくけこ"] },
  ],
});

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;

describe("library store", () => {
  let library: Library;
  let clock: number;
  let ids: number;

  beforeEach(async () => {
    clock = 1000;
    ids = 0;
    library = await openLibrary({
      factory: new IDBFactory(),
      newId: () => `book-${++ids}`,
      now: () => clock,
    });
  });

  it("starts empty", async () => {
    expect(await library.list()).toEqual([]);
  });

  it("stores a book with its chapters and original file", async () => {
    const book = await library.add(parsed("こころ"), bytes("raw"));
    expect(book).toMatchObject({
      id: "book-1",
      title: "こころ",
      author: "作者",
      format: "epub",
      chapterTitles: ["一", "二"],
      chapterLengths: [5, 5],
      addedAt: 1000,
      lastOpenedAt: null,
      position: { chapter: 0, paragraph: 0 },
      progress: 0,
    });
    expect(await library.chapter(book.id, 1)).toEqual({ bookId: "book-1", index: 1, title: "二", paragraphs: ["かきくけこ"] });
    expect(new TextDecoder().decode(await library.file(book.id) ?? new ArrayBuffer(0))).toBe("raw");
  });

  it("keeps the names the book's ruby taught", async () => {
    const book = await library.add({ ...parsed("化物語"), names: { 余接: "よつぎ" } }, bytes("x"));
    expect(book.names).toEqual({ 余接: "よつぎ" });
    expect((await library.get(book.id))?.names).toEqual({ 余接: "よつぎ" });
  });

  it("keeps the cover image", async () => {
    const book = await library.add({ ...parsed("表紙"), cover: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }) }, bytes("x"));
    const stored = await library.get(book.id);
    expect(stored?.cover?.type).toBe("image/png");
    expect(stored?.cover?.bytes.byteLength).toBe(3);
  });

  it("lists the most recently opened or added books first", async () => {
    const first = await library.add(parsed("一冊目"), bytes("a"));
    clock = 2000;
    await library.add(parsed("二冊目"), bytes("b"));
    clock = 3000;
    await library.markOpened(first.id);
    expect((await library.list()).map((b) => b.title)).toEqual(["一冊目", "二冊目"]);
  });

  it("saves the reading position and progress", async () => {
    const book = await library.add(parsed("本"), bytes("a"));
    await library.savePosition(book.id, { chapter: 1, paragraph: 0 }, 0.5);
    expect(await library.get(book.id)).toMatchObject({ position: { chapter: 1, paragraph: 0 }, progress: 0.5 });
  });

  it("deletes a book with its chapters and file", async () => {
    const book = await library.add(parsed("消す"), bytes("a"));
    await library.remove(book.id);
    expect(await library.get(book.id)).toBeNull();
    expect(await library.chapter(book.id, 0)).toBeNull();
    expect(await library.file(book.id)).toBeNull();
    expect(await library.list()).toEqual([]);
  });

  it("returns null for unknown books", async () => {
    expect(await library.get("missing")).toBeNull();
    await expect(library.savePosition("missing", { chapter: 0, paragraph: 0 }, 0)).resolves.toBeUndefined();
  });
});
