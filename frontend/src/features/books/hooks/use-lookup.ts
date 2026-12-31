import { hiraganaToKatakana, katakanaToHiragana } from "ippo-extension/core/kana";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Token, WordQuery } from "@/features/reader";
import { type JpEngine, loadJpEngine } from "../model/jp-engine";
import type { SelectedText } from "./use-selection";

type Found =
  | { kind: "waiting" }
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "word"; token: Token }
  | { kind: "words"; words: Token[] }
  | { kind: "none"; text: string };

export type Lookup = Found & {
  /** What was selected, when it cut a word and the search grew to all of it. */
  only: string | null;
  /** The learner went on from what the selection first showed. */
  refined: boolean;
  choose: (word: Token) => void;
  lookUpOnly: () => void;
  back: () => void;
};

type Search = { text: string; start: number; reading?: string; words: Token[] };
type Step = Found | { kind: "search"; search: Search };
type Refinement = { of: SelectedText; word: Token | null };

const isWord = (token: Token) => Boolean(token.entryId || token.name);

function readingOf(tokens: Token[]): string | undefined {
  const readings = tokens.map((token) => token.word?.reading);
  return readings.every((reading) => reading !== undefined) ? readings.join("") : undefined;
}

async function search(engine: JpEngine, { text, start, reading }: Search): Promise<Token | null> {
  const word: WordQuery = { surface: text, basicForm: text, ...(reading && { reading: hiraganaToKatakana(reading) }) };
  const { entries, names } = await engine.lookup(word);
  const token = { id: `s${start}-${text.length}`, segments: [{ base: text }], word, start };
  const kana = reading && katakanaToHiragana(reading);
  const entry = entries.find((candidate) => kana && candidate.kana.includes(kana)) ?? entries[0];
  if (entry) return { ...token, entryId: `jmdict:${entry.id}` };
  return names?.length ? { ...token, name: true } : null;
}

/** What the dictionary has for the selected text: an entry for all of it
 *  however the reader split it, or else its words. */
export function useLookup(selected: SelectedText | null, load: () => Promise<JpEngine> = loadJpEngine): Lookup {
  const [refinement, setRefinement] = useState<Refinement | null>(null);
  const [answer, setAnswer] = useState<{ to: Search; found: Token | null | "failed" } | null>(null);
  const refined = refinement !== null && refinement.of === selected ? refinement : null;

  const whole = useMemo<Step>(() => {
    if (!selected) return { kind: "loading" };
    if (selected.pending) return { kind: "waiting" };
    const { text, range, tokens } = selected;
    if (tokens.length === 1 && isWord(tokens[0]!)) return { kind: "word", token: tokens[0]! };
    return {
      kind: "search",
      search: { text, start: range.start, reading: readingOf(tokens), words: tokens.filter(isWord) },
    };
  }, [selected]);
  const part = useMemo<Step | null>(() => {
    if (!refined) return null;
    if (refined.word) return { kind: "word", token: refined.word };
    const { text, raw, rawStart } = refined.of;
    return { kind: "search", search: { text: raw, start: rawStart, words: [] } };
  }, [refined]);
  const step = part ?? whole;

  const wanted = step.kind === "search" ? step.search : null;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    load()
      .then((engine) => search(engine, wanted))
      .catch((error: unknown) => {
        console.error("[ippo] dictionary lookup failed", error);
        return "failed" as const;
      })
      .then((found) => {
        if (live) setAnswer({ to: wanted, found });
      });
    return () => {
      live = false;
    };
  }, [wanted, load]);

  const choose = useCallback((word: Token) => selected && setRefinement({ of: selected, word }), [selected]);
  const lookUpOnly = useCallback(() => selected && setRefinement({ of: selected, word: null }), [selected]);
  const back = useCallback(() => setRefinement(null), []);

  const cut = selected && !refined && selected.raw !== selected.text;
  return {
    ...settle(step, answer?.to === wanted ? answer?.found : undefined),
    only: cut ? selected.raw : null,
    refined: refined !== null,
    choose,
    lookUpOnly,
    back,
  };
}

function settle(step: Step, found: Token | null | "failed" | undefined): Found {
  if (step.kind !== "search") return step;
  if (found === undefined) return { kind: "loading" };
  if (found === "failed") return { kind: "failed" };
  if (found) return { kind: "word", token: found };
  const { words, text } = step.search;
  return words.length > 0 ? { kind: "words", words } : { kind: "none", text };
}
