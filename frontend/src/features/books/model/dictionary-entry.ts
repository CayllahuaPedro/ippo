import type { LookupResult, PartResult } from "ippo-extension/core/messages";
import { katakanaToHiragana } from "ippo-extension/core/kana";
import type { DictEntry } from "ippo-extension/core/types";
import { pitchName, type DictionaryEntry, type EntryPart, type WordQuery, type WordState } from "@/features/reader";

const GLOSS_SENSES = 3;
const ITEM_PREFIX = "jmdict:";

type Pitch = { accent: number; pitchLabel: string };

function knownPitch(kana: string, accentPos: number | null): Pitch | null {
  const name = accentPos === null ? null : pitchName(kana, accentPos);
  return accentPos === null || name === null ? null : { accent: accentPos, pitchLabel: name };
}

const UNKNOWN_PITCH = { accent: null, pitchLabel: "Pitch unknown" };

const NO_PITCH = { accent: null, pitchLabel: null };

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
  const kana = entry.kana.find((k) => k === part.reading) ?? entry.kana[0] ?? "";
  return {
    id: `${ITEM_PREFIX}${entry.id}`,
    lemma: entry.kanji.includes(part.word) || entry.kana.includes(part.word) ? part.word : (entry.kanji[0] ?? entry.kana[0]),
    kana,
    gloss: entry.senses[0]?.gloss[0] ?? "",
    ...knownPitch(kana, part.accentPos),
  };
}

function partsOf(lookup: LookupResult, partIds?: string[]): EntryPart[] {
  return (lookup.parts ?? []).flatMap((part) => partEntry(part, partIds) ?? []);
}

const MAX_NAME_GLOSSES = 3;

/** A proper name's card: JMnedict's readings when it knows the name, else the tokenizer's. */
export function toNameEntry(lookup: LookupResult, word: WordQuery): DictionaryEntry | null {
  const names = lookup.names ?? [];
  const reading = word.reading ? katakanaToHiragana(word.reading) : null;
  const kana = names.flatMap((n) => n.kana).find((k) => k === reading) ?? reading ?? names[0]?.kana[0];
  if (!kana) return null;
  return {
    id: `name:${word.surface}`,
    lemma: word.surface,
    kana,
    ...(knownPitch(kana, lookup.accentPos) ?? NO_PITCH),
    glosses: [...new Set(names.flatMap((n) => n.gloss))].slice(0, MAX_NAME_GLOSSES),
    state: "known",
    frequencyRank: null,
    derivation: [word.surface],
    kanji: null,
    name: { kinds: [...new Set(names.flatMap((n) => n.types))] },
  };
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
  const kana = kanaOf(entry, word);
  return {
    id: `${ITEM_PREFIX}${entry.id}`,
    lemma,
    kana,
    ...(knownPitch(kana, lookup.accentPos) ?? (parts.length > 0 ? NO_PITCH : UNKNOWN_PITCH)),
    glosses: entry.senses.slice(0, GLOSS_SENSES).map((sense) => sense.gloss.join(", ")),
    state,
    frequencyRank: null,
    derivation: word.surface === lemma ? [lemma] : [word.surface, lemma],
    kanji: null,
    ...(parts.length > 0 && { parts }),
  };
}
