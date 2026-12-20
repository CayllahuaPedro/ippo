// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import { analyzeText, type AnalyzeDeps } from '../src/core/analyze';
import { bookNameReading, type BookNames } from '../src/core/properNames';
import { baseReadings, initTokenizer, tokenize } from '../src/core/tokenizer';

const book: BookNames = { 斧乃木: 'おののぎ', 余接: 'よつぎ' };

const deps: AnalyzeDeps = {
  tokenize,
  baseReadings,
  findCompounds: async () => ({}),
  findExpressions: async () => ({}),
  findNames: async (candidates) =>
    Object.fromEntries(
      candidates.flatMap(({ form }) => {
        const reading = bookNameReading(form, book);
        return reading ? [[form, reading]] : [];
      }),
    ),
  annotate: async (tokens) => ({ accents: tokens.map(() => null) }),
  resolveItems: async (queries) => queries.map(() => null),
};

describe('book names on real kuromoji tokens', () => {
  beforeAll(async () => {
    await initTokenizer('node_modules/kuromoji/dict');
  }, 60_000);

  it('joins 斧乃木余接 into one name read おののぎよつぎ from the book ruby', async () => {
    const out = await analyzeText('斧乃木余接は言った', deps);
    expect(out[0].surface).toBe('斧乃木余接');
    expect(out[0].reading).toBe('おののぎよつぎ');
    expect(out[0].name).toBe(true);
  });
});
