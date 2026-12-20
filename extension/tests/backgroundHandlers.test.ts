import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll } from 'vitest';
import { importNames, isNamesImported, openDb } from '../src/core/db';
import { unpackName } from '../src/core/names';
import { handleBackgroundMessage } from '../src/core/backgroundHandlers';
import type { DictEntry } from '../src/core/types';
import type { LookupResult, ResolveItemsResult } from '../src/core/messages';

const assets = {
  entries: [
    {
      id: '1',
      kanji: ['飼う'],
      kana: ['かう'],
      forms: ['飼う', 'かう'],
      senses: [{ pos: ['v5u'], gloss: ['to keep (a pet)'] }],
    },
    {
      id: '2',
      kanji: ['食肉目'],
      kana: ['しょくにくもく'],
      forms: ['食肉目', 'しょくにくもく'],
      senses: [{ pos: ['n'], gloss: ['Carnivora'] }],
    },
    {
      id: '3',
      kanji: ['食肉'],
      kana: ['しょくにく'],
      forms: ['食肉', 'しょくにく'],
      senses: [{ pos: ['n'], gloss: ['meat'] }],
    },
    {
      id: '4',
      kanji: [],
      kana: ['ことば'],
      forms: ['ことば'],
      senses: [{ pos: ['n'], gloss: ['word'] }],
    },
    {
      id: '5',
      kanji: [],
      kana: ['コンピューターウイルス', 'コンピュータウイルス'],
      forms: ['コンピューターウイルス', 'コンピュータウイルス'],
      senses: [{ pos: ['n'], gloss: ['computer virus'] }],
    },
    {
      id: '6',
      kanji: ['目'],
      kana: ['もく'],
      forms: ['目', 'もく'],
      senses: [{ pos: ['n'], gloss: ['order (taxonomy)'] }],
    },
    {
      id: '7',
      kanji: ['目'],
      kana: ['め'],
      forms: ['目', 'め'],
      senses: [{ pos: ['n'], gloss: ['eye'] }],
    },
    {
      id: '8',
      kanji: ['しか無い'],
      kana: ['しかない'],
      forms: ['しか無い', 'しかない'],
      senses: [{ pos: ['exp', 'adj-i'], gloss: ['have no choice but'] }],
    },
    {
      id: '9',
      kanji: [],
      kana: ['には'],
      forms: ['には'],
      senses: [{ pos: ['exp', 'prt'], gloss: ['in order to'] }],
    },
  ] as DictEntry[],
  pitch: { '飼う|かう': 1, 飼う: 1, '食肉目|しょくにくもく': 4, '目|め': 1 },
};
const loadAssets = async () => assets;
const loadPosTags = async () => ({
  v5u: "Godan verb with 'u' ending",
  n: 'noun (common) (futsuumeishi)',
});

describe('handleBackgroundMessage', () => {
  let db: IDBDatabase;
  beforeAll(async () => {
    db = await openDb();
  });

  it('ensure-imported imports once', async () => {
    const ensure = () =>
      handleBackgroundMessage(db, { type: 'ensure-imported' }, loadAssets, loadPosTags);
    expect(await ensure()).toEqual({ ok: true });
    expect(await ensure()).toEqual({ ok: true });
  });

  it('annotate returns accents per token (reading in katakana)', async () => {
    const res = await handleBackgroundMessage(
      db,
      {
        type: 'annotate',
        tokens: [
          { basicForm: '飼う', surface: '飼っ', reading: 'カッ' },
          { basicForm: '謎', surface: '謎', reading: 'ナゾ' },
        ],
      },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ accents: [1, null] });
  });

  it('resolve-items returns an item ref per token and null when out of dictionary', async () => {
    const res = await handleBackgroundMessage(
      db,
      {
        type: 'resolve-items',
        tokens: [
          { basicForm: '飼う', surface: '飼っ', baseReadings: ['カウ'] },
          { basicForm: '謎', surface: '謎', baseReadings: [] },
        ],
      },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ items: [{ itemId: 'jmdict:1', ambiguous: false }, null] });
  });

  it('resolve-items marks homographs without a reading as ambiguous', async () => {
    const res = (await handleBackgroundMessage(
      db,
      { type: 'resolve-items', tokens: [{ basicForm: '目', surface: '目', baseReadings: [] }] },
      loadAssets,
      loadPosTags,
    )) as ResolveItemsResult;
    expect(res.items[0]).toEqual({ itemId: 'jmdict:6', ambiguous: true, candidates: ['jmdict:6', 'jmdict:7'] });
  });

  it('lookup returns entries, accent and the descriptions of their pos tags', async () => {
    const res = (await handleBackgroundMessage(
      db,
      { type: 'lookup', basicForm: '飼う', surface: '飼っ', reading: 'カッ' },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect(res.entries[0].senses[0].gloss).toEqual(['to keep (a pet)']);
    expect(res.accentPos).toBe(1);
    expect(res.posTags).toEqual({ v5u: "Godan verb with 'u' ending" });
  });

  it('find-compounds returns existing forms with their JMdict reading', async () => {
    const res = await handleBackgroundMessage(
      db,
      { type: 'find-compounds', forms: ['食肉目', '肉目', 'ことば'] },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { 食肉目: 'しょくにくもく', ことば: 'ことば' } });
  });

  it('find-compounds uses an all-kana candidate as its own reading', async () => {
    const res = await handleBackgroundMessage(
      db,
      { type: 'find-compounds', forms: ['コンピュータウイルス'] },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { コンピュータウイルス: 'コンピュータウイルス' } });
  });

  it('find-compounds with no forms returns an empty map', async () => {
    const res = await handleBackgroundMessage(
      db,
      { type: 'find-compounds', forms: [] },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: {} });
  });

  it('find-expressions returns only forms whose entry is a non-particle expression', async () => {
    const res = await handleBackgroundMessage(
      db,
      { type: 'find-expressions', forms: ['しかない', 'には', '食肉目', 'ないしか'] },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { しかない: 'しかない' } });
  });

  it('find-expressions reads a kanji expression from its kana', async () => {
    const res = await handleBackgroundMessage(
      db,
      { type: 'find-expressions', forms: ['しか無い'] },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { しか無い: 'しかない' } });
  });

  it('lookup with parts returns part entries in the same response', async () => {
    const res = (await handleBackgroundMessage(
      db,
      {
        type: 'lookup',
        surface: '食肉目',
        basicForm: '食肉目',
        reading: 'ショクニクモク',
        parts: [
          { surface: '食肉', basicForm: '食肉', reading: 'ショクニク' },
          { surface: '目', basicForm: '目', reading: 'メ' },
        ],
      },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect(res.accentPos).toBe(4);
    expect(res.entries.map((e) => e.id)).toContain('2');
    expect(res.parts).toEqual([
      {
        word: '食肉',
        reading: 'しょくにく',
        entries: [expect.objectContaining({ id: '3' })],
        accentPos: null,
      },
      { word: '目', reading: 'め', entries: expect.any(Array), accentPos: 1 },
    ]);
  });

  it.each([
    ['モク', ['6', '7']],
    ['メ', ['7', '6']],
  ])('lookup parts prefer entries matching the part reading %s', async (reading, ids) => {
    const res = (await handleBackgroundMessage(
      db,
      {
        type: 'lookup',
        surface: '食肉目',
        basicForm: '食肉目',
        parts: [{ surface: '目', basicForm: '目', reading }],
      },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect(res.parts![0].entries.map((e) => e.id)).toEqual(ids);
  });

  it('lookup without parts has no parts field', async () => {
    const res = (await handleBackgroundMessage(
      db,
      { type: 'lookup', basicForm: '飼う', surface: '飼っ', reading: 'カッ' },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect('parts' in res).toBe(false);
  });
});

describe('proper names', () => {
  const names = [
    unpackName(['2', ['羽川'], ['うかわ'], ['surname'], ['Ukawa']]),
    unpackName(['1', ['羽川'], ['はねかわ'], ['surname'], ['Hanekawa']]),
    unpackName(['3', ['斧乃木'], ['おののぎ'], ['surname', 'fict'], ['Ononoki']]),
    unpackName(['4', ['食肉'], ['しょくにく'], ['surname'], ['Shokuniku']]),
  ];

  async function importedDb(name: string) {
    const db = await openDb(name);
    await handleBackgroundMessage(db, { type: 'ensure-imported' }, loadAssets, loadPosTags);
    return db;
  }

  async function waitForNames(db: IDBDatabase) {
    for (let i = 0; i < 50 && !(await isNamesImported(db)); i++) await new Promise((r) => setTimeout(r, 10));
  }

  it('answers find-names empty while the names import starts in the background', async () => {
    const db = await importedDb('names-lazy');
    let loads = 0;
    const loadNames = async () => {
      loads++;
      return names;
    };
    const find = () =>
      handleBackgroundMessage(db, { type: 'find-names', candidates: [{ form: '斧乃木' }] }, loadAssets, loadPosTags, loadNames);
    expect(await find()).toEqual({ found: {} });
    await find();
    await waitForNames(db);
    expect(loads).toBe(1);
    expect(await find()).toEqual({ found: { 斧乃木: 'おののぎ' } });
  });

  it('picks the reading the tokenizer heard, else the oldest entry, and skips JMdict words', async () => {
    const db = await importedDb('names-pick');
    await importNames(db, names);
    const res = await handleBackgroundMessage(
      db,
      {
        type: 'find-names',
        candidates: [{ form: '羽川', reading: 'ウカワ' }, { form: '斧乃木' }, { form: '食肉' }, { form: '謎' }],
      },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { 羽川: 'うかわ', 斧乃木: 'おののぎ' } });
    const oldest = await handleBackgroundMessage(db, { type: 'find-names', candidates: [{ form: '羽川' }] }, loadAssets, loadPosTags);
    expect(oldest).toEqual({ found: { 羽川: 'はねかわ' } });
  });

  it('reads names from the book before JMnedict, even before JMnedict is imported', async () => {
    const db = await importedDb('names-book');
    const bookNames = { 斧乃木: 'おののぎ', 余接: 'よつぎ' };
    const find = () =>
      handleBackgroundMessage(
        db,
        { type: 'find-names', candidates: [{ form: '斧乃木余接' }, { form: '斧乃木' }, { form: '羽川' }], bookNames },
        loadAssets,
        loadPosTags,
      );
    expect(await find()).toEqual({ found: { 斧乃木余接: 'おののぎよつぎ', 斧乃木: 'おののぎ' } });
    await importNames(db, names);
    expect(await find()).toEqual({ found: { 斧乃木余接: 'おののぎよつぎ', 斧乃木: 'おののぎ', 羽川: 'はねかわ' } });
  });

  it('drops a book reading JMdict already has for that form, but not another reading', async () => {
    const db = await importedDb('names-book-jmdict');
    const res = await handleBackgroundMessage(
      db,
      {
        type: 'find-names',
        candidates: [{ form: '食肉' }, { form: '目' }],
        bookNames: { 食肉: 'しょくにく', 目: 'まなこ' },
      },
      loadAssets,
      loadPosTags,
    );
    expect(res).toEqual({ found: { 目: 'まなこ' } });
  });

  it('looks up a name only when JMdict has no entry', async () => {
    const db = await importedDb('names-lookup');
    await importNames(db, names);
    const name = (await handleBackgroundMessage(
      db,
      { type: 'lookup', basicForm: '斧乃木', surface: '斧乃木', reading: 'オノノギ' },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect(name.entries).toEqual([]);
    expect(name.names?.map((n) => n.id)).toEqual(['3']);
    const word = (await handleBackgroundMessage(
      db,
      { type: 'lookup', basicForm: '食肉', surface: '食肉' },
      loadAssets,
      loadPosTags,
    )) as LookupResult;
    expect(word.entries).toHaveLength(1);
    expect(word.names).toBeUndefined();
  });
});
