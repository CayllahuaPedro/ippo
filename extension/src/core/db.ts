import type { DictEntry, NameEntry, PitchMap } from './types';

const DB_NAME = 'migaku-jp';
const DB_VERSION = 3;
const NAMES_IMPORTED = 'names-imported';
const CHUNK = 2000;

export function openDb(name = DB_NAME): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = req.result;
      if (event.oldVersion < 2) {
        if (db.objectStoreNames.contains('entries')) db.deleteObjectStore('entries');
        const entries = db.createObjectStore('entries', { keyPath: 'id' });
        entries.createIndex('forms', 'forms', { multiEntry: true });
        if (!db.objectStoreNames.contains('pitch')) db.createObjectStore('pitch');
        if (db.objectStoreNames.contains('meta')) req.transaction!.objectStore('meta').clear();
        else db.createObjectStore('meta');
      }
      if (event.oldVersion < 3) {
        db.createObjectStore('names', { keyPath: 'id' }).createIndex('forms', 'forms', { multiEntry: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqResult<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function isImported(db: IDBDatabase): Promise<boolean> {
  const tx = db.transaction('meta', 'readonly');
  const value = await reqResult(tx.objectStore('meta').get('imported'));
  return value === true;
}

export async function importData(
  db: IDBDatabase,
  entries: DictEntry[],
  pitch: PitchMap,
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  const keys = Object.keys(pitch);
  const total = entries.length + keys.length;
  for (let i = 0; i < entries.length; i += CHUNK) {
    const tx = db.transaction('entries', 'readwrite');
    const store = tx.objectStore('entries');
    for (const e of entries.slice(i, i + CHUNK)) store.put(e);
    await txDone(tx);
    onProgress?.(Math.min(i + CHUNK, entries.length), total);
  }
  for (let i = 0; i < keys.length; i += CHUNK) {
    const tx = db.transaction('pitch', 'readwrite');
    const store = tx.objectStore('pitch');
    for (const k of keys.slice(i, i + CHUNK)) store.put(pitch[k], k);
    await txDone(tx);
    onProgress?.(entries.length + Math.min(i + CHUNK, keys.length), total);
  }
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put(true, 'imported');
  await txDone(tx);
}

export async function isNamesImported(db: IDBDatabase): Promise<boolean> {
  const tx = db.transaction('meta', 'readonly');
  return (await reqResult(tx.objectStore('meta').get(NAMES_IMPORTED))) === true;
}

export async function importNames(
  db: IDBDatabase,
  names: NameEntry[],
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  for (let i = 0; i < names.length; i += CHUNK) {
    const tx = db.transaction('names', 'readwrite');
    const store = tx.objectStore('names');
    for (const name of names.slice(i, i + CHUNK)) store.put(name);
    await txDone(tx);
    onProgress?.(Math.min(i + CHUNK, names.length), names.length);
  }
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put(true, NAMES_IMPORTED);
  await txDone(tx);
}

export async function lookupNames(db: IDBDatabase, form: string): Promise<NameEntry[]> {
  const tx = db.transaction('names', 'readonly');
  return reqResult(tx.objectStore('names').index('forms').getAll(form));
}

export async function lookupEntries(
  db: IDBDatabase,
  form: string,
): Promise<DictEntry[]> {
  const tx = db.transaction('entries', 'readonly');
  const idx = tx.objectStore('entries').index('forms');
  return reqResult(idx.getAll(form));
}

export async function getAccent(
  db: IDBDatabase,
  term: string,
  reading?: string,
): Promise<number | null> {
  const keys = reading ? [`${term}|${reading}`, term] : [term];
  const tx = db.transaction('pitch', 'readonly');
  const store = tx.objectStore('pitch');
  for (const key of keys) {
    const value = await reqResult(store.get(key));
    if (typeof value === 'number') return value;
  }
  return null;
}
