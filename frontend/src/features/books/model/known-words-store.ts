import { done, request } from "@/lib/idb";

const DB_NAME = "ippo-known-words";
const DB_VERSION = 1;
const WORDS = "words";

export type KnownWords = {
  list(): Promise<Set<string>>;
  add(itemId: string): Promise<void>;
  remove(itemId: string): Promise<void>;
};

type KnownWordsOptions = {
  factory?: IDBFactory;
  name?: string;
  now?: () => number;
};

type KnownWord = {
  itemId: string;
  markedAt: number;
};

function open(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, DB_VERSION);
    req.onupgradeneeded = () => req.result.createObjectStore(WORDS, { keyPath: "itemId" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** The JMdict items the learner marked as known on this device, keyed by item id. */
export async function openKnownWords({
  factory = indexedDB,
  name = DB_NAME,
  now = Date.now,
}: KnownWordsOptions = {}): Promise<KnownWords> {
  const db = await open(factory, name);

  const write = async (change: (store: IDBObjectStore) => void) => {
    const tx = db.transaction(WORDS, "readwrite");
    change(tx.objectStore(WORDS));
    await done(tx);
  };

  return {
    async list() {
      const keys = await request(db.transaction(WORDS).objectStore(WORDS).getAllKeys());
      return new Set(keys.map(String));
    },

    add: (itemId) => write((store) => store.put({ itemId, markedAt: now() } satisfies KnownWord)),

    remove: (itemId) => write((store) => store.delete(itemId)),
  };
}

let shared: Promise<KnownWords> | null = null;

export function sharedKnownWords(): Promise<KnownWords> {
  shared ??= openKnownWords();
  return shared;
}
