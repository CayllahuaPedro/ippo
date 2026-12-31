import { done, request } from "@/lib/idb";

const DB_NAME = "ippo-translations";
const DB_VERSION = 1;
const TRANSLATIONS = "translations";

export type TranslationStore = {
  get(text: string, to: string): Promise<string | null>;
  put(text: string, to: string, translation: string): Promise<void>;
};

type StoreOptions = { factory?: IDBFactory; name?: string };

export async function openTranslations({
  factory = indexedDB,
  name = DB_NAME,
}: StoreOptions = {}): Promise<TranslationStore> {
  const opening = factory.open(name, DB_VERSION);
  opening.onupgradeneeded = () => {
    opening.result.createObjectStore(TRANSLATIONS);
  };
  const db = await request(opening);

  return {
    async get(text, to) {
      const found = await request(db.transaction(TRANSLATIONS).objectStore(TRANSLATIONS).get([to, text]));
      return (found as string | undefined) ?? null;
    },
    async put(text, to, translation) {
      const tx = db.transaction(TRANSLATIONS, "readwrite");
      tx.objectStore(TRANSLATIONS).put(translation, [to, text]);
      await done(tx);
    },
  };
}
