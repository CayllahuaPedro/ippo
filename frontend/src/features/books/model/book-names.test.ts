import { IDBFactory } from "fake-indexeddb";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book, BookFormat, ParsedBook } from "../types";
import { withBookNames } from "./book-names";
import { type Library, openLibrary } from "./library-store";

const CONTAINER = `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>`;
const OPF = `<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>`;
const CHAPTER = `<html xmlns="http://www.w3.org/1999/xhtml"><body><p><ruby>斧乃木<rt>おののぎ</rt></ruby><ruby>余接<rt>よつぎ</rt></ruby>を語る</p></body></html>`;

async function epubFile(): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file("META-INF/container.xml", CONTAINER);
  zip.file("content.opf", OPF);
  zip.file("c1.xhtml", CHAPTER);
  return zip.generateAsync({ type: "arraybuffer" });
}

describe("withBookNames", () => {
  let library: Library;

  beforeEach(async () => {
    library = await openLibrary({ factory: new IDBFactory() });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function importedBeforeNames(file: ArrayBuffer, format: BookFormat = "epub"): Promise<Book> {
    const { names: _, ...parsed }: ParsedBook = {
      title: "憑物語",
      author: null,
      format,
      cover: null,
      names: {},
      chapters: [{ title: "一", paragraphs: ["斧乃木余接を語る"] }],
    };
    return library.add(parsed as ParsedBook, file);
  }

  it("collects the names of a book imported before they were kept, and stores them", async () => {
    const book = await importedBeforeNames(await epubFile());
    const names = { 斧乃木: "おののぎ", 余接: "よつぎ" };
    expect((await withBookNames(library, book)).names).toEqual(names);
    expect((await library.get(book.id))?.names).toEqual(names);
  });

  it("keeps the reading position", async () => {
    const book = await importedBeforeNames(await epubFile());
    const position = { chapter: 0, paragraph: 3 };
    await library.savePosition(book.id, position, 0.4);
    await withBookNames(library, book);
    expect(await library.get(book.id)).toMatchObject({ position, progress: 0.4 });
  });

  it("does not read the file of a book that already has its names", async () => {
    const book = { ...(await importedBeforeNames(await epubFile())), names: {} };
    expect(await withBookNames(library, book)).toBe(book);
  });

  it("leaves a TXT book as it is", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const book = await importedBeforeNames(new ArrayBuffer(1), "txt");
    expect(await withBookNames(library, book)).toBe(book);
    expect(warn).not.toHaveBeenCalled();
  });

  it("returns the book without names when its file cannot be read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const book = await importedBeforeNames(new ArrayBuffer(1));
    expect(await withBookNames(library, book)).toBe(book);
    expect((await library.get(book.id))?.names).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });
});
