import type { RenderToken } from "ippo-extension/core/annotate";
import type {
  AnnotateResult,
  FindCompoundsResult,
  FindExpressionsResult,
  FindNamesResult,
  LookupResult,
  Msg,
  ResolveItemsResult,
} from "ippo-extension/core/messages";
import type { NameRow } from "ippo-extension/core/names";
import type { BookNames } from "ippo-extension/core/properNames";
import type { DictEntry, PitchMap, PosTagMap } from "ippo-extension/core/types";
import type { WordQuery } from "@/features/reader";
import { jpAssetUrl } from "./jp-assets";
import { combineDownloads, type DownloadProgress, readWithProgress } from "./download";
import { createChannel } from "./progress-channel";
import type { EngineProgress } from "./reader-loader";

export type JpEngine = {
  /** `names` are the book's ruby readings, tried before JMnedict. */
  analyze(text: string, names?: BookNames): Promise<RenderToken[]>;
  lookup(word: WordQuery): Promise<LookupResult>;
};

const DICTIONARY_DB = "ippo-dictionary";
// kuromoji joins file names with path.join, which turns "https://" into "https:/",
// so its dictionary must be served from this origin.
const KUROMOJI_DICT = "/jp/kuromoji/";
const REPORT_EVERY_MS = 100;

/** Where the first visit's dictionary install has got to, for the reader to show. */
export const engineProgress = createChannel<EngineProgress>({ stage: "preparing" });

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(jpAssetUrl(path));
  if (!response.ok) throw new Error(`${path} could not be loaded (${response.status})`);
  return response.json() as Promise<T>;
}

async function downloadDictionary(): Promise<{ entries: DictEntry[]; pitch: PitchMap }> {
  const paths = ["/dict/jmdict.min.json", "/dict/pitch.json"];
  const parts: DownloadProgress[] = paths.map(() => ({ loaded: 0, total: null }));
  let reportedAt = 0;
  const report = () => {
    if (Date.now() - reportedAt < REPORT_EVERY_MS) return;
    reportedAt = Date.now();
    engineProgress.set({ stage: "downloading", ...combineDownloads(parts) });
  };
  const responses = await Promise.all(paths.map((path) => fetch(jpAssetUrl(path))));
  responses.forEach((response, i) => {
    if (!response.ok) throw new Error(`${paths[i]} could not be loaded (${response.status})`);
  });
  report();
  const [entries, pitch] = await Promise.all(
    responses.map(async (response, i) =>
      JSON.parse(
        await readWithProgress(response, (loaded, total) => {
          parts[i] = { loaded, total };
          report();
        }),
      ),
    ),
  );
  return { entries: entries as DictEntry[], pitch: pitch as PitchMap };
}

async function buildEngine(): Promise<JpEngine> {
  engineProgress.set({ stage: "preparing" });
  const [tokenizer, { analyzeText }, { handleBackgroundMessage }, { openDb, isImported, importData }, { unpackName }] =
    await Promise.all([
      import("ippo-extension/core/tokenizer"),
      import("ippo-extension/core/analyze"),
      import("ippo-extension/core/backgroundHandlers"),
      import("ippo-extension/core/db"),
      import("ippo-extension/core/names"),
    ]);

  const db = await openDb(DICTIONARY_DB);
  let posTags: Promise<PosTagMap> | null = null;
  const send = (msg: Msg) =>
    handleBackgroundMessage(
      db,
      msg,
      downloadDictionary,
      () => (posTags ??= fetchJson<PosTagMap>("/dict/pos-tags.json")),
      async () => (await fetchJson<NameRow[]>("/dict/names.min.json")).map(unpackName),
    );

  const installed = !(await isImported(db));
  const install = async () => {
    if (!installed) return;
    const { entries, pitch } = await downloadDictionary();
    engineProgress.set({ stage: "saving", done: 0, total: entries.length + Object.keys(pitch).length });
    await importData(db, entries, pitch, (done, total) =>
      engineProgress.set({ stage: "saving", done, total }),
    );
  };

  await Promise.all([tokenizer.initTokenizer(KUROMOJI_DICT), install()]);
  engineProgress.set({ stage: "ready", installed });

  return {
    analyze: (text, names) =>
      analyzeText(text, {
        tokenize: tokenizer.tokenize,
        baseReadings: tokenizer.baseReadings,
        findCompounds: async (forms) =>
          ((await send({ type: "find-compounds", forms })) as FindCompoundsResult).found,
        findExpressions: async (forms) =>
          ((await send({ type: "find-expressions", forms })) as FindExpressionsResult).found,
        findNames: async (candidates) =>
          ((await send({ type: "find-names", candidates, bookNames: names })) as FindNamesResult).found,
        annotate: async (tokens) => (await send({ type: "annotate", tokens })) as AnnotateResult,
        resolveItems: async (tokens) =>
          ((await send({ type: "resolve-items", tokens })) as ResolveItemsResult).items,
      }),
    lookup: async (word) => (await send({ type: "lookup", ...word })) as LookupResult,
  };
}

let shared: Promise<JpEngine> | null = null;

/** Loads kuromoji and the dictionary once per page. The first visit also
 *  imports JMdict into IndexedDB, which is the slow part. */
export function loadJpEngine(): Promise<JpEngine> {
  shared ??= buildEngine().catch((error: unknown) => {
    shared = null;
    throw error;
  });
  return shared;
}
