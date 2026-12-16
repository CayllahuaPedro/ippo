import { done, request } from "@/lib/idb";
import type { Conversation } from "../types";

const DB_NAME = "ippo-tutor";
const DB_VERSION = 1;
const CONVERSATIONS = "conversations";
const BY_BOOK_SENTENCE = "bookSentence";

export type ConversationStore = {
  find(bookId: string, sentence: string): Promise<Conversation | null>;
  list(): Promise<Conversation[]>;
  save(conversation: Conversation): Promise<void>;
  remove(id: string): Promise<void>;
};

type StoreOptions = { factory?: IDBFactory; name?: string };

function open(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(name, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result
        .createObjectStore(CONVERSATIONS, { keyPath: "id" })
        .createIndex(BY_BOOK_SENTENCE, ["bookId", "sentence"]);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function openConversations({
  factory = indexedDB,
  name = DB_NAME,
}: StoreOptions = {}): Promise<ConversationStore> {
  const db = await open(factory, name);
  const read = () => db.transaction(CONVERSATIONS).objectStore(CONVERSATIONS);

  const write = async (change: (store: IDBObjectStore) => void) => {
    const tx = db.transaction(CONVERSATIONS, "readwrite");
    change(tx.objectStore(CONVERSATIONS));
    await done(tx);
  };

  return {
    async find(bookId, sentence) {
      const found = await request(read().index(BY_BOOK_SENTENCE).get([bookId, sentence]));
      return (found as Conversation | undefined) ?? null;
    },
    async list() {
      const all = (await request(read().getAll())) as Conversation[];
      return all.sort((a, b) => b.updatedAt - a.updatedAt);
    },
    save: (conversation) => write((store) => store.put(conversation)),
    remove: (id) => write((store) => store.delete(id)),
  };
}
