import type { LookupResult, PartResult } from "ippo-extension/core/messages";
import { katakanaToHiragana } from "ippo-extension/core/kana";
import type { DictEntry } from "ippo-extension/core/types";
import type { DictionaryEntry, EntryPart, WordQuery, WordState } from "@/features/reader";

const GLOSS_SENSES = 3;
const ITEM_PREFIX = "jmdict:";

function pitch(accentPos: number | null): Pick<DictionaryEntry, "pitchDrop" | "pitchLabel"> {
  if (accentPos === null || accentPos < 0) return { pitchDrop: null, pitchLabel: "Pitch unknown" };
  if (accentPos === 0) return { pitchDrop: null, pitchLabel: "Heiban" };
  return { pitchDrop: accentPos - 1, pitchLabel: `Pitch ${accentPos}` };
}

function lemmaOf(entry: DictEntry, word: WordQuery): string {
  return entry.kanji.includes(word.basicForm) || entry.kana.includes(word.basicForm)
    ? word.basicForm
    : (entry.kanji[0] ?? entry.kana[0] ?? word.basicForm);
}

function kanaOf(entry: DictEntry, word: WordQuery): string {
  const reading = word.reading ? katakanaToHiragana(word.reading) : null;
  return entry.kana.find((kana) => kana === reading) ?? entry.kana[0] ?? reading ?? "";
}

function partEntry(part: PartResult, partIds?: string[]): EntryPart | null {
  const entry = partIds
    ? part.entries.find((e) => partIds.includes(`${ITEM_PREFIX}${e.id}`))
    : part.entries[0];
  if (!entry) return null;
  return {
    id: `${ITEM_PREFIX}${entry.id}`,
    lemma: entry.kanji.includes(part.word) || entry.kana.includes(part.word) ? part.word : (entry.kanji[0] ?? entry.kana[0]),
    kana: entry.kana.find((kana) => kana === part.reading) ?? entry.kana[0] ?? "",
    gloss: entry.senses[0]?.gloss[0] ?? "",
  };
}

function partsOf(lookup: LookupResult, partIds?: string[]): EntryPart[] {
  return (lookup.parts ?? []).flatMap((part) => partEntry(part, partIds) ?? []);
}

export const glossOf = (glosses: string[]) => glosses.join("; ");

export function toDictionaryEntry(
  lookup: LookupResult,
  word: WordQuery,
  itemId: string,
  state: WordState,
  partIds?: string[],
): DictionaryEntry | null {
  const entry = lookup.entries.find((e) => `${ITEM_PREFIX}${e.id}` === itemId) ?? lookup.entries[0];
  if (!entry) return null;
  const lemma = lemmaOf(entry, word);
  const parts = partsOf(lookup, partIds);
  return {
    id: `${ITEM_PREFIX}${entry.id}`,
    lemma,
    kana: kanaOf(entry, word),
    ...pitch(lookup.accentPos),
    glosses: entry.senses.slice(0, GLOSS_SENSES).map((sense) => sense.gloss.join(", ")),
    state,
    frequencyRank: null,
    derivation: word.surface === lemma ? [lemma] : [word.surface, lemma],
    kanji: null,
    ...(parts.length > 0 && { parts }),
  };
}
