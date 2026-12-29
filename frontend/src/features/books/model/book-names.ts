import type { Book } from "../types";
import type { Library } from "./library-store";

/** Books imported before names were collected get them from their stored EPUB, once. */
export async function withBookNames(library: Library, book: Book): Promise<Book> {
  if (book.names || book.format !== "epub") return book;
  try {
    const file = await library.file(book.id);
    if (!file) return book;
    const { parseEpub } = await import("./epub");
    const { names } = await parseEpub(file);
    await library.saveNames(book.id, names);
    return { ...book, names };
  } catch (error) {
    console.warn("[ippo] could not collect the book's names", error);
    return book;
  }
}
