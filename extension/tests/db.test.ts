import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll } from 'vitest';
import { openDb, importData, importNames, isImported, isNamesImported, lookupEntries, lookupNames, getAccent } from '../src/core/db';
import { unpackName } from '../src/core/names';
import type { DictEntry } from '../src/core/types';

const entries: DictEntry[] = [
  {
    id: '1',
    kanji: ['猫'],
    kana: ['ねこ'],
    forms: ['猫', 'ねこ'],
    common: true,
    senses: [{ pos: ['n'], gloss: ['cat'] }],
  },
];
const pitch = { '猫|ねこ': 1, 猫: 1 };

describe('db schema upgrade', () => {
  it('drops a version-1 import so the dictionary is imported again with the common flag', async () => {
    const v1 = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('migaku-jp-upgrade', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('entries', { keyPath: 'id' }).createIndex('forms', 'forms', { multiEntry: true });
        db.createObjectStore('pitch');
        db.createObjectStore('meta').put(true, 'imported');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    v1.close();

    const upgraded = await openDb('migaku-jp-upgrade');
    expect(await isImported(upgraded)).toBe(false);
    upgraded.close();
  });

  it('adds the names store to a version-2 database without dropping its dictionary', async () => {
    const v2 = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('migaku-jp-v2', 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore('entries', { keyPath: 'id' }).createIndex('forms', 'forms', { multiEntry: true });
        db.createObjectStore('pitch');
        db.createObjectStore('meta').put(true, 'imported');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    v2.close();

    const upgraded = await openDb('migaku-jp-v2');
    expect(await isImported(upgraded)).toBe(true);
    expect(await isNamesImported(upgraded)).toBe(false);
    expect(await lookupNames(upgraded, '乃木')).toEqual([]);
    upgraded.close();
  });
});

describe('names', () => {
  it('imports names apart from the dictionary and looks them up by form', async () => {
    const db = await openDb('migaku-jp-names');
    const nogi = unpackName(['5585701', ['乃木'], ['のぎ'], ['place', 'surname'], ['Nogi']]);
    await importNames(db, [nogi]);
    expect(await isNamesImported(db)).toBe(true);
    expect(await isImported(db)).toBe(false);
    expect(await lookupNames(db, '乃木')).toEqual([nogi]);
    expect(await lookupNames(db, 'のぎ')).toEqual([]);
    expect(await lookupEntries(db, '乃木')).toEqual([]);
    db.close();
  });
});

describe('db', () => {
  let db: IDBDatabase;

  beforeAll(async () => {
    db = await openDb();
  });

  it('starts not imported', async () => {
    expect(await isImported(db)).toBe(false);
  });

  it('imports and looks up by any form', async () => {
    await importData(db, entries, pitch);
    expect(await isImported(db)).toBe(true);
    expect((await lookupEntries(db, '猫'))[0].senses[0].gloss).toEqual(['cat']);
    expect((await lookupEntries(db, 'ねこ'))[0].id).toBe('1');
    expect(await lookupEntries(db, '犬')).toEqual([]);
  });

  it('gets accent with reading fallback', async () => {
    expect(await getAccent(db, '猫', 'ねこ')).toBe(1);
    expect(await getAccent(db, '猫')).toBe(1);
    expect(await getAccent(db, '犬', 'いぬ')).toBeNull();
  });
});

describe('import progress', () => {
  it('reports rows written out of the total, ending at the total', async () => {
    const db = await openDb('migaku-jp-progress');
    const many: DictEntry[] = Array.from({ length: 4500 }, (_, i) => ({ ...entries[0], id: String(i) }));
    const reports: [number, number][] = [];
    await importData(db, many, pitch, (done, total) => reports.push([done, total]));
    expect(reports.length).toBeGreaterThan(1);
    expect(reports.every(([, total]) => total === 4502)).toBe(true);
    expect(reports.map(([done]) => done)).toEqual([...reports.map(([done]) => done)].sort((a, b) => a - b));
    expect(reports.at(-1)).toEqual([4502, 4502]);
    db.close();
  });
});
