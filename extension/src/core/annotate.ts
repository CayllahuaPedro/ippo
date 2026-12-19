import type { JpToken } from './tokenizer';
import { classifyPitch, type PitchPattern } from './pitch';
import { furigana } from './furigana';
import { katakanaToHiragana } from './kana';
import type { ItemRef } from './item';
import type { TokenQuery } from './messages';
import { PROPER_NOUN } from './properNames';

export interface RenderToken {
  surface: string;
  ruby: string | null;
  pattern: PitchPattern;
  basicForm: string;
  reading?: string;
  parts?: TokenQuery[];
  item?: ItemRef;
  partItems?: ItemRef[];
  /** The tokenizer or the names dictionary says this is a proper name. */
  name?: true;
}

export function buildRenderTokens(
  tokens: JpToken[],
  accents: (number | null)[],
  items: (ItemRef | null | undefined)[] = [],
  partItems: ItemRef[][] = [],
): RenderToken[] {
  return tokens.map((t, i) => {
    const reading = t.reading ? katakanaToHiragana(t.reading) : undefined;
    const accent = accents[i] ?? null;
    return {
      surface: t.surface,
      ruby: furigana(t.surface, t.reading).ruby,
      pattern: reading ? classifyPitch(reading, accent) : 'unknown',
      basicForm: t.basicForm,
      reading,
      ...(t.parts && { parts: t.parts }),
      ...(items[i] && { item: items[i] }),
      ...(partItems[i]?.length ? { partItems: partItems[i] } : {}),
      ...(t.posDetail === PROPER_NOUN && { name: true as const }),
    };
  });
}
