import { isImported, importData, importNames, isNamesImported, lookupEntries, lookupNames, getAccent } from './db';
import { hasKanji, katakanaToHiragana } from './kana';
import { isExpressionEntry } from './expressions';
import { resolveItem } from './item';
import type {
  AnnotateResult,
  ErrorResult,
  FindCompoundsResult,
  LookupResult,
  Msg,
  ResolveItemsResult,
  TokenQuery,
} from './messages';
import { bookNameReading, type BookNames, type NameCandidate } from './properNames';
import type { DictEntry, NameEntry, PitchMap, PosTagMap } from './types';

type AssetLoader = () => Promise<{ entries: DictEntry[]; pitch: PitchMap }>;
type PosTagLoader = () => Promise<PosTagMap>;
type NameLoader = () => Promise<NameEntry[]>;

const namesImports = new WeakMap<IDBDatabase, Promise<void>>();

/**
 * Starts importing the names dictionary once per database, without waiting for
 * it: names are a large second file, and JMdict lookups must not wait on it.
 */
function startNamesImport(db: IDBDatabase, loadNames: NameLoader): void {
  if (namesImports.has(db)) return;
  const importing = (async () => {
    if (!(await isNamesImported(db))) await importNames(db, await loadNames());
  })().catch((error: unknown) => {
    namesImports.delete(db);
    console.warn('[ippo] names dictionary not imported; names stay split', error);
  });
  namesImports.set(db, importing);
}

const sameReading = (a: string, b: string) => katakanaToHiragana(a) === katakanaToHiragana(b);

async function bookNamesFound(
  db: IDBDatabase,
  candidates: NameCandidate[],
  bookNames: BookNames,
): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const { form } of candidates) {
    const reading = bookNameReading(form, bookNames);
    if (!reading) continue;
    const entries = await lookupEntries(db, form);
    if (!entries.some((e) => e.kana.some((k) => sameReading(k, reading)))) found[form] = reading;
  }
  return found;
}

async function jmnedictFound(db: IDBDatabase, candidates: NameCandidate[]): Promise<Record<string, string>> {
  const found: Record<string, string> = {};
  for (const { form, reading } of candidates) {
    if ((await lookupEntries(db, form)).length > 0) continue;
    const names = (await lookupNames(db, form)).toSorted((a, b) => Number(a.id) - Number(b.id));
    const kana = names.flatMap((n) => n.kana);
    const chosen = (reading && kana.find((k) => sameReading(k, reading))) ?? kana[0];
    if (chosen) found[form] = chosen;
  }
  return found;
}

/** The book's own ruby answers first; JMnedict covers the rest once it is imported. */
async function findNames(
  db: IDBDatabase,
  candidates: NameCandidate[],
  bookNames: BookNames = {},
  loadNames?: NameLoader,
): Promise<FindCompoundsResult> {
  const fromBook = await bookNamesFound(db, candidates, bookNames);
  const rest = candidates.filter(({ form }) => !Object.hasOwn(fromBook, form));
  if (!(await isNamesImported(db))) {
    if (loadNames) startNamesImport(db, loadNames);
    return { found: fromBook };
  }
  return { found: { ...(await jmnedictFound(db, rest)), ...fromBook } };
}

async function namesFor(db: IDBDatabase, query: TokenQuery): Promise<NameEntry[]> {
  if (!(await isNamesImported(db))) return [];
  const names = await lookupNames(db, query.surface);
  return names.length > 0 || query.basicForm === query.surface ? names : lookupNames(db, query.basicForm);
}

async function findForms(
  db: IDBDatabase,
  forms: string[],
  accept: (entry: DictEntry) => boolean,
): Promise<FindCompoundsResult> {
  const matches = await Promise.all(
    forms.map(async (form) => [form, (await lookupEntries(db, form)).find(accept)] as const),
  );
  const found: Record<string, string> = {};
  for (const [form, entry] of matches) {
    if (entry) found[form] = hasKanji(form) ? (entry.kana[0] ?? form) : form;
  }
  return { found };
}

async function lookupByBasicFormOrSurface(db: IDBDatabase, query: TokenQuery) {
  const entries = await lookupEntries(db, query.basicForm);
  if (entries.length === 0 && query.surface !== query.basicForm) {
    return lookupEntries(db, query.surface);
  }
  return entries;
}

export async function handleBackgroundMessage(
  db: IDBDatabase,
  msg: Msg,
  loadAssets: AssetLoader,
  loadPosTags: PosTagLoader,
  loadNames?: NameLoader,
):Promise<{ ok: true } | AnnotateResult | FindCompoundsResult | ResolveItemsResult | LookupResult | ErrorResult | undefined> {
  switch (msg.type) {
    case 'ensure-imported': {
      if (!(await isImported(db))) {
        const { entries, pitch } = await loadAssets();
        await importData(db, entries, pitch);
      }
      return { ok: true };
    }
    case 'annotate': {
      const accents = await Promise.all(
        msg.tokens.map((t) =>
          getAccent(
            db,
            t.basicForm,
            t.reading ? katakanaToHiragana(t.reading) : undefined,
          ),
        ),
      );
      return { accents };
    }
    case 'resolve-items': {
      const items = await Promise.all(
        msg.tokens.map(async (query) => {
          const forms = new Map<string, DictEntry[]>();
          for (const form of new Set([query.basicForm, query.surface])) {
            forms.set(form, await lookupEntries(db, form));
          }
          return resolveItem(query, (form) => forms.get(form) ?? []);
        }),
      );
      return { items };
    }
    case 'find-compounds':
      return findForms(db, msg.forms, () => true);
    case 'find-expressions':
      return findForms(db, msg.forms, isExpressionEntry);
    case 'find-names':
      return findNames(db, msg.candidates, msg.bookNames, loadNames);
    case 'lookup': {
      const entries = await lookupByBasicFormOrSurface(db, msg);
      const accentPos = await getAccent(
        db,
        msg.basicForm,
        msg.reading ? katakanaToHiragana(msg.reading) : undefined,
      );
      const allPosTags = await loadPosTags();
      const posTags = Object.fromEntries(
        entries
          .flatMap((e) => e.senses.flatMap((s) => s.pos))
          .filter((code) => code in allPosTags)
          .map((code) => [code, allPosTags[code]]),
      );
      const names = entries.length === 0 ? await namesFor(db, msg) : [];
      if (names.length > 0) return { entries, accentPos, posTags, names };
      if (!msg.parts) return { entries, accentPos, posTags };
      const parts = await Promise.all(
        msg.parts.map(async (part) => {
          const reading = part.reading ? katakanaToHiragana(part.reading) : undefined;
          const partEntries = await lookupByBasicFormOrSurface(db, part);
          const matchesReading = (e: DictEntry) => (reading && e.kana.includes(reading) ? 0 : 1);
          return {
            word: part.basicForm,
            reading,
            entries: partEntries.toSorted((a, b) => matchesReading(a) - matchesReading(b)),
            accentPos: await getAccent(db, part.basicForm, reading),
          };
        }),
      );
      return { entries, accentPos, posTags, parts };
    }
    default:
      return undefined;
  }
}
