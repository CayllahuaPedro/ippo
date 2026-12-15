import type { RenderToken } from "ippo-extension/core/annotate";
import type {
  AnnotateResult,
  FindCompoundsResult,
  LookupResult,
  Msg,
  ResolveItemsResult,
} from "ippo-extension/core/messages";
import type { DictEntry, PitchMap, PosTagMap } from "ippo-extension/core/types";
import type { WordQuery } from "@/features/reader";

export type JpEngine = {
  analyze(text: string): Promise<RenderToken[]>;
  lookup(word: WordQuery): Promise<LookupResult>;
};

const ASSETS = "/jp";
const DICTIONARY_DB = "ippo-dictionary";

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(`${ASSETS}${path}`);
  if (!response.ok) throw new Error(`${path} could not be loaded (${response.status})`);
  return response.json() as Promise<T>;
}

async function buildEngine(): Promise<JpEngine> {
  const [tokenizer, { analyzeText }, { handleBackgroundMessage }, { openDb }] = await Promise.all([
    import("ippo-extension/core/tokenizer"),
    import("ippo-extension/core/analyze"),
    import("ippo-extension/core/backgroundHandlers"),
    import("ippo-extension/core/db"),
  ]);

  const db = await openDb(DICTIONARY_DB);
  let posTags: Promise<PosTagMap> | null = null;
  const loadAssets = async () => {
    const [entries, pitch] = await Promise.all([
      fetchJson<DictEntry[]>("/dict/jmdict.min.json"),
      fetchJson<PitchMap>("/dict/pitch.json"),
    ]);
    return { entries, pitch };
  };
  const send = (msg: Msg) =>
    handleBackgroundMessage(db, msg, loadAssets, () => (posTags ??= fetchJson<PosTagMap>("/dict/pos-tags.json")));

  await Promise.all([tokenizer.initTokenizer(`${ASSETS}/kuromoji/`), send({ type: "ensure-imported" })]);

  return {
    analyze: (text) =>
      analyzeText(text, {
        tokenize: tokenizer.tokenize,
        baseReadings: tokenizer.baseReadings,
        findCompounds: async (forms) => ((await send({ type: "find-compounds", forms })) as FindCompoundsResult).found,
        annotate: async (tokens) => (await send({ type: "annotate", tokens })) as AnnotateResult,
        resolveItems: async (tokens) => ((await send({ type: "resolve-items", tokens })) as ResolveItemsResult).items,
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
