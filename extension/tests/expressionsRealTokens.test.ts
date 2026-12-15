// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import { analyzeText, type AnalyzeDeps } from '../src/core/analyze';
import { isExpressionEntry } from '../src/core/expressions';
import { resolveItem } from '../src/core/item';
import { baseReadings, initTokenizer, tokenize } from '../src/core/tokenizer';
import type { DictEntry } from '../src/core/types';

const entries: DictEntry[] = [
  {
    id: '2026790',
    kanji: ['しか無い'],
    kana: ['しかない'],
    forms: ['しか無い', 'しかない'],
    common: true,
    senses: [{ pos: ['exp', 'adj-i'], gloss: ['have no choice but'] }],
  },
  {
    id: '2215430',
    kanji: [],
    kana: ['には'],
    forms: ['には'],
    common: true,
    senses: [{ pos: ['exp', 'prt'], gloss: ['in order to'] }],
  },
];
const byForm = (form: string) => entries.filter((e) => e.forms.includes(form));

const findExpressions = async (forms: string[]) =>
  Object.fromEntries(
    forms.flatMap((form) => {
      const entry = byForm(form).find(isExpressionEntry);
      return entry ? [[form, entry.kana[0]]] : [];
    }),
  );

const deps: AnalyzeDeps = {
  tokenize,
  baseReadings,
  findCompounds: async () => ({}),
  findExpressions,
  annotate: async (tokens) => ({ accents: tokens.map(() => null) }),
  resolveItems: async (queries) => queries.map((q) => resolveItem(q, byForm)),
};

describe('expressions on real kuromoji tokens', () => {
  beforeAll(async () => {
    await initTokenizer('node_modules/kuromoji/dict');
  }, 60_000);

  it('merges しかない in 今しかない and resolves it to its JMdict entry', async () => {
    const out = await analyzeText('今しかない', deps);
    expect(out.map((t) => t.surface)).toEqual(['今', 'しかない']);
    expect(out[1].basicForm).toBe('しかない');
    expect(out[1].item?.itemId).toBe('jmdict:2026790');
  });

  it('merges the inflected しかなかっ and leaves た on its own', async () => {
    const out = await analyzeText('しかなかった', deps);
    expect(out.map((t) => [t.surface, t.basicForm])).toEqual([
      ['しかなかっ', 'しかない'],
      ['た', 'た'],
    ]);
    expect(out[0].item?.itemId).toBe('jmdict:2026790');
  });

  it('keeps the particle には split', async () => {
    const out = await analyzeText('東京には', deps);
    expect(out.map((t) => t.surface)).toEqual(['東京', 'に', 'は']);
  });
});
