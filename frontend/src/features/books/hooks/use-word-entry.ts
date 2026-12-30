import { sentenceRuby } from "ippo-extension/core/ruby";
import { useCallback, useEffect, useState } from "react";
import type { DictionaryEntry, TokenPick } from "@/features/reader";
import { type CardClient, createCardClient } from "../model/card-client";
import { toDictionaryEntry, toNameEntry } from "../model/dictionary-entry";
import { type JpEngine, loadJpEngine } from "../model/jp-engine";
import { mineRequest } from "../model/mine-request";
import { paragraphIndexOf } from "../model/paragraphs";
import { sentenceOfPick } from "../model/sentence";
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
  /** A translation already made of this exact sentence; it never asks for a new one. */
  keptTranslation?: (sentence: string) => Promise<string | null>;
};

/** A word and the paragraph it was found in. */
export type WordPick = Pick<TokenPick, "key" | "token">;

export type LookupStatus = "idle" | "loading" | "ready" | "not-found";

export function useWordEntry(
  pick: WordPick | null,
  context: WordContext,
  client: CardClient = defaultClient,
  load: () => Promise<JpEngine> = loadJpEngine,
) {
  const [entry, setEntry] = useState<DictionaryEntry | null>(null);
  const [lookup, setLookup] = useState<LookupStatus>("idle");
  const [mineState, setMineState] = useState<MineState>("checking");
  const { deck, known, onMined, paragraphs, book, chapter, keptTranslation } = context;

  const word = pick?.token.word;
  const itemId = pick?.token.entryId;
  const partIds = pick?.token.partEntryIds;
  const isName = pick?.token.name === true;

  useEffect(() => {
    setEntry(null);
    if (!word || (!itemId && !isName)) return setLookup("idle");
    let live = true;
    setLookup("loading");
    setMineState("checking");
    (async () => {
      const result = await (await load()).lookup(word);
      if (!live) return;
      const found = itemId
        ? toDictionaryEntry(result, word, itemId, "unknown", partIds)
        : toNameEntry(result, word);
      setEntry(found);
      setLookup(found ? "ready" : "not-found");
      if (found && itemId) {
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
  }, [word, itemId, isName, partIds, client, load]);

  const mine = useCallback(async () => {
    if (!entry || entry.name || !pick || (mineState !== "idle" && mineState !== "failed")) return;
    const paragraph = paragraphIndexOf(pick.key) ?? 0;
    const sentence = sentenceOfPick(pick, paragraphs);
    setMineState("saving");
    // Furigana is a nicety: a sentence that can't be analysed is still worth a card.
    const ruby = await load()
      .then((engine) => engine.analyze(sentence))
      .then(sentenceRuby)
      .catch((error: unknown) => {
        console.warn("[ippo] no furigana for this sentence", error);
        return null;
      });
    const translation = (await keptTranslation?.(sentence)) ?? "";
    const state = await client.mine(
      mineRequest({
        entry,
        sentence,
        translation,
        sentenceRuby: ruby,
        book,
        position: { chapter, paragraph },
        origin: window.location.origin,
      }),
    );
    setMineState(state);
    if (state === "mined") onMined(entry.id);
  }, [entry, pick, mineState, paragraphs, book, chapter, client, load, onMined, keptTranslation]);

  const state = isName ? "known" : mineState === "mined" ? "learning" : wordState(itemId ?? "", known, deck);
  const shown = entry ? { ...entry, state } : null;

  return { entry: shown, lookup, mineState, mine };
}
