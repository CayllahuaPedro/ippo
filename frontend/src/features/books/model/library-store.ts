import type { Book, ParsedBook, ReadingPosition, StoredChapter, StoredCover } from "../types";

const DB_NAME = "ippo-library";
const DB_VERSION = 1;
const BOOKS = "books";
const CHAPTERS = "chapters";
const FILES = "files";

export type Library = {
  list(): Promise<Book[]>;
  get(id: string): Promise<Book | null>;
  chapter(bookId: string, index: number): Promise<StoredChapter | null>;
  file(id: string): Promise<ArrayBuffer | null>;
  add(parsed: ParsedBook, file: ArrayBuffer): Promise<Book>;
  remove(id: string): Promise<void>;
  markOpened(id: string): Promise<void>;
  savePosition(id: string, position: ReadingPosition, progress: number): Promise<void>;
};

type LibraryOptions = {
  factory?: IDBFactory;
  name?: string;
  newId?: () => string;
  now?: () => number;
};

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("transaction aborted"));
  });
}

function open(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore(BOOKS, { keyPath: "id" });
      db.createObjectStore(FILES);
      db.createObjectStore(CHAPTERS, { keyPath: ["bookId", "index"] }).createIndex("bookId", "bookId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function coverOf(blob: Blob | null): Promise<StoredCover | null> {
  return blob ? { type: blob.type, bytes: await blob.arrayBuffer() } : null;
}

const recency = (book: Book) => book.lastOpenedAt ?? book.addedAt;

export async function openLibrary({
  factory = indexedDB,
  name = DB_NAME,
  newId = () => crypto.randomUUID(),
  now = Date.now,
}: LibraryOptions = {}): Promise<Library> {
  const db = await open(factory, name);

  const get = async (id: string) => ((await request(db.transaction(BOOKS).objectStore(BOOKS).get(id))) as Book | undefined) ?? null;

  const update = async (id: string, change: (book: Book) => Book) => {
    const tx = db.transaction(BOOKS, "readwrite");
    const store = tx.objectStore(BOOKS);
    const book = (await request(store.get(id))) as Book | undefined;
    if (book) store.put(change(book));
    await done(tx);
  };

  return {
    async list() {
      const books = (await request(db.transaction(BOOKS).objectStore(BOOKS).getAll())) as Book[];
      return books.toSorted((a, b) => recency(b) - recency(a));
    },

    get,

    async chapter(bookId, index) {
      const chapter = await request(db.transaction(CHAPTERS).objectStore(CHAPTERS).get([bookId, index]));
      return (chapter as StoredChapter | undefined) ?? null;
    },

    async file(id) {
      return ((await request(db.transaction(FILES).objectStore(FILES).get(id))) as ArrayBuffer | undefined) ?? null;
    },

    async add(parsed, file) {
      const book: Book = {
        id: newId(),
        title: parsed.title,
        author: parsed.author,
        format: parsed.format,
        cover: await coverOf(parsed.cover),
        chapterTitles: parsed.chapters.map((c) => c.title),
        chapterLengths: parsed.chapters.map((c) => c.paragraphs.reduce((sum, p) => sum + p.length, 0)),
        addedAt: now(),
        lastOpenedAt: null,
        position: { chapter: 0, paragraph: 0 },
        progress: 0,
      };
      const tx = db.transaction([BOOKS, CHAPTERS, FILES], "readwrite");
      tx.objectStore(BOOKS).put(book);
      tx.objectStore(FILES).put(file, book.id);
      parsed.chapters.forEach((chapter, index) => {
        const stored: StoredChapter = { bookId: book.id, index, ...chapter };
        tx.objectStore(CHAPTERS).put(stored);
      });
      await done(tx);
      return book;
    },

    async remove(id) {
      const tx = db.transaction([BOOKS, CHAPTERS, FILES], "readwrite");
      tx.objectStore(BOOKS).delete(id);
      tx.objectStore(FILES).delete(id);
      const chapters = tx.objectStore(CHAPTERS);
      for (const key of await request(chapters.index("bookId").getAllKeys(id))) chapters.delete(key);
      await done(tx);
    },

    markOpened: (id) => update(id, (book) => ({ ...book, lastOpenedAt: now() })),

    savePosition: (id, position, progress) => update(id, (book) => ({ ...book, position, progress })),
  };
}

let shared: Promise<Library> | null = null;

export function sharedLibrary(): Promise<Library> {
  shared ??= openLibrary();
  return shared;
}
