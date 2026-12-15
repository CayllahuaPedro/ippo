import { useCallback, useEffect, useState } from "react";
import type { DictionaryEntry, TokenPick } from "@/features/reader";
import { type CardClient, createCardClient } from "../model/card-client";
import { toDictionaryEntry } from "../model/dictionary-entry";
import { type JpEngine, loadJpEngine } from "../model/jp-engine";
import { mineRequest } from "../model/mine-request";
import { paragraphIndexOf } from "../model/paragraphs";
import { sentenceAt } from "../model/sentence";
import { wordState } from "../model/word-state";
import type { MineState } from "../types";

const defaultClient = createCardClient();

export type WordContext = {
  book: { id: string; title: string };
  chapter: number;
  paragraphs: string[];
  deck: ReadonlySet<string>;
  known: ReadonlySet<string>;
  onMined: (itemId: string) => void;
};

export type LookupStatus = "idle" | "loading" | "ready" | "not-found";

export function useWordEntry(
  pick: TokenPick | null,
  context: WordContext,
  client: CardClient = defaultClient,
  load: () => Promise<JpEngine> = loadJpEngine,
) {
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [lookup, setLookup] = useState<LookupStatus>("idle");
  const [mineState, setMineState] = useState<MineState>("checking");
  const { deck, known, onMined, paragraphs, book, chapter } = context;

  const word = pick?.token.word;
  const itemId = pick?.token.entryId;
  const partIds = pick?.token.partEntryIds;

  useEffect(() => {
    setEntry(null);
    if (!word || !itemId) return setLookup("idle");
    let live = true;
    setLookup("loading");
    setMineState("checking");
    (async () => {
      const result = await (await load()).lookup(word);
      if (!live) return;
      const found = toDictionaryEntry(result, word, itemId, "unknown", partIds);
      setEntry(found);
      setLookup(found ? "ready" : "not-found");
      if (found) {
        const state = await client.status(found.id);
        if (live) setMineState(state);
      }
    })().catch((error: unknown) => {
      console.error("[ippo] dictionary lookup failed", error);
      if (live) setLookup("not-found");
    });
    return () => {
      live = false;
    };
  }, [word, itemId, partIds, client, load]);

  const mine = useCallback(async () => {
    if (!entry || !pick || (mineState !== "idle" && mineState !== "failed")) return;
    const paragraph = paragraphIndexOf(pick.key) ?? 0;
    const text = paragraphs[paragraph] ?? "";
    const surface = pick.token.word?.surface ?? entry.lemma;
    setMineState("saving");
    const state = await client.mine(
      mineRequest({
        entry,
        sentence: sentenceAt(text, pick.token.start ?? Math.max(0, text.indexOf(surface)), surface.length),
        book,
        position: { chapter, paragraph },
        origin: window.location.origin,
      }),
    );
    setMineState(state);
    if (state === "mined") onMined(entry.id);
  }, [entry, pick, mineState, paragraphs, book, chapter, client, onMined]);

  const state = mineState === "mined" ? "learning" : wordState(itemId ?? "", known, deck);
  const shown = entry ? { ...entry, state } : null;

  return { entry: shown, lookup, mineState, mine };
}
