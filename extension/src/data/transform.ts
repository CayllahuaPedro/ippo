import type { DictEntry, NameEntry, PitchMap, PosTagMap } from '../core/types';

interface RawWord {
  id: string;
  kanji: { text: string; common?: boolean }[];
  kana: { text: string; common?: boolean }[];
  sense: { partOfSpeech: string[]; gloss: { text: string }[] }[];
}

export function transformJmdict(words: RawWord[]): DictEntry[] {
  return words.map((w) => {
    const kanji = w.kanji.map((k) => k.text);
    const kana = w.kana.map((k) => k.text);
    return {
      id: w.id,
      kanji,
      kana,
      forms: [...new Set([...kanji, ...kana])],
      common: [...w.kanji, ...w.kana].some((f) => f.common === true),
      senses: w.sense.map((s) => ({
        pos: s.partOfSpeech,
        gloss: s.gloss.map((g) => g.text),
      })),
    };
  });
}

interface RawName {
  id: string;
  kanji: { text: string }[];
  kana: { text: string }[];
  translation: { type: string[]; translation: { lang: string; text: string }[] }[];
}

/**
 * Kana forms are left out of the index when a name has kanji: a kana-only
 * form like あい would otherwise shadow ordinary words written in kana.
 */
export function transformJmnedict(words: RawName[]): NameEntry[] {
  return words.map((w) => {
    const kanji = w.kanji.map((k) => k.text);
    const kana = w.kana.map((k) => k.text);
    return {
      id: w.id,
      kanji,
      kana,
      forms: kanji.length > 0 ? kanji : kana,
      types: [...new Set(w.translation.flatMap((t) => t.type))],
      gloss: w.translation.flatMap((t) =>
        t.translation.filter((g) => g.lang === 'eng').map((g) => g.text),
      ),
    };
  });
}

export function transformPosTags(tags: PosTagMap, words: RawWord[]): PosTagMap {
  const used = new Set(words.flatMap((w) => w.sense.flatMap((s) => s.partOfSpeech)));
  return Object.fromEntries(Object.entries(tags).filter(([code]) => used.has(code)));
}

export function transformPitch(accentsTxt: string): PitchMap {
  const map: PitchMap = {};
  for (const line of accentsTxt.split('\n')) {
    if (!line.trim()) continue;
    const [term, reading, accents] = line.split('\t');
    if (!term || !accents) continue;
    const first = parseInt(accents.split(',')[0], 10);
    if (Number.isNaN(first)) continue;
    const key = `${term}|${reading || term}`;
    if (!(key in map)) map[key] = first;
    if (!(term in map)) map[term] = first;
  }
  return map;
}
