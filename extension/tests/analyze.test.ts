import { describe, it, expect, vi, afterEach } from 'vitest';
import { analyzeText, type AnalyzeDeps } from '../src/core/analyze';
import { classifyPitch } from '../src/core/pitch';
import type { JpToken } from '../src/core/tokenizer';
import type { TokenQuery } from '../src/core/messages';
import type { ItemQuery, ItemRef } from '../src/core/item';

const compoundTokens: JpToken[] = [
  { surface: '食肉', basicForm: '食肉', reading: 'ショクニク', pos: '名詞', posDetail: '一般' },
  { surface: '目', basicForm: '目', reading: 'モク', pos: '名詞', posDetail: '接尾' },
  { surface: 'の', basicForm: 'の', reading: 'ノ', pos: '助詞', posDetail: '連体化' },
];

function makeDeps(overrides: Partial<AnalyzeDeps> = {}): AnalyzeDeps {
  return {
    tokenize: async () => compoundTokens,
    findCompounds: async () => ({ 食肉目: 'しょくにくもく' }),
    findExpressions: async () => ({}),
    annotate: async () => ({ accents: [4, null] }),
    baseReadings: async (t) => (t.reading ? [t.reading] : []),
    resolveItems: async (queries) => queries.map(() => null),
    ...overrides,
  };
}

afterEach(() => vi.restoreAllMocks());

describe('analyzeText', () => {
  it('merges a compound and annotates it as one token', async () => {
    const annotated: TokenQuery[][] = [];
    const out = await analyzeText(
      '食肉目の',
      makeDeps({
        annotate: async (tokens) => {
          annotated.push(tokens);
          return { accents: [4, null] };
        },
      }),
    );
    expect(annotated).toEqual([
      [
        { basicForm: '食肉目', surface: '食肉目', reading: 'ショクニクモク' },
        { basicForm: 'の', surface: 'の', reading: 'ノ' },
      ],
    ]);
    expect(out[0].pattern).toBe(classifyPitch('しょくにくもく', 4));
    expect(out[0].parts).toHaveLength(2);
    expect(out[1].parts).toBeUndefined();
  });

  it('sends no compound lookup when there are no candidates', async () => {
    const findCompounds = vi.fn(async () => ({}));
    const out = await analyzeText(
      'の',
      makeDeps({ tokenize: async () => [compoundTokens[2]], findCompounds, annotate: async () => ({ accents: [null] }) }),
    );
    expect(findCompounds).not.toHaveBeenCalled();
    expect(out).toHaveLength(1);
  });

  it('annotates unmerged and warns once when the compound lookup fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = new Error('boom');
    const annotated: TokenQuery[][] = [];
    const out = await analyzeText(
      '食肉目の',
      makeDeps({
        findCompounds: async () => {
          throw error;
        },
        annotate: async (tokens) => {
          annotated.push(tokens);
          return { accents: [null, null, null] };
        },
      }),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('[ippo] compound lookup failed, annotating unmerged', error);
    expect(annotated[0].map((t) => t.surface)).toEqual(['食肉', '目', 'の']);
    expect(out.map((t) => t.surface)).toEqual(['食肉', '目', 'の']);
  });

  describe('expressions', () => {
    const ima: JpToken = { surface: '今', basicForm: '今', reading: 'イマ', pos: '名詞', posDetail: '副詞可能' };
    const shika: JpToken = { surface: 'しか', basicForm: 'しか', reading: 'シカ', pos: '助詞', posDetail: '係助詞' };
    const nai: JpToken = { surface: 'ない', basicForm: 'ない', reading: 'ナイ', pos: '助動詞', posDetail: '*' };
    const shikanaiRef: ItemRef = { itemId: 'jmdict:2026790', ambiguous: false };

    it('merges an expression and resolves it as one item', async () => {
      const findExpressions = vi.fn(async () => ({ しかない: 'しかない' }));
      const queries: ItemQuery[][] = [];
      const out = await analyzeText(
        '今しかない',
        makeDeps({
          tokenize: async () => [ima, shika, nai],
          findCompounds: async () => ({}),
          findExpressions,
          annotate: async () => ({ accents: [1, null] }),
          resolveItems: async (q) => {
            queries.push(q);
            return q.map((query) => (query.basicForm === 'しかない' ? shikanaiRef : null));
          },
        }),
      );
      expect(findExpressions).toHaveBeenCalledWith(expect.arrayContaining(['しかない']));
      expect(out.map((t) => t.surface)).toEqual(['今', 'しかない']);
      expect(queries[0].map((q) => q.basicForm)).toEqual(['今', 'しかない']);
      expect(out[1].item).toEqual(shikanaiRef);
      expect(out[1].parts?.map((p) => p.surface)).toEqual(['しか', 'ない']);
    });

    it('resolves the trackable parts of an expression in the same batch', async () => {
      const ame: JpToken = { surface: '雨', basicForm: '雨', reading: 'アメ', pos: '名詞', posDetail: '一般' };
      const ga: JpToken = { surface: 'が', basicForm: 'が', reading: 'ガ', pos: '助詞', posDetail: '格助詞' };
      const fut: JpToken = { surface: '降っ', basicForm: '降る', reading: 'フッ', pos: '動詞', posDetail: '自立' };
      const ta: JpToken = { surface: 'た', basicForm: 'た', reading: 'タ', pos: '助動詞', posDetail: '*' };
      const refs: Record<string, ItemRef> = {
        雨が降る: { itemId: 'jmdict:2', ambiguous: false },
        雨: { itemId: 'jmdict:1', ambiguous: false },
        降る: { itemId: 'jmdict:3', ambiguous: false },
      };
      const queries: ItemQuery[][] = [];
      const out = await analyzeText(
        '雨が降った',
        makeDeps({
          tokenize: async () => [ame, ga, fut, ta],
          findCompounds: async () => ({}),
          findExpressions: async () => ({ 雨が降る: 'あめがふる' }),
          annotate: async () => ({ accents: [null, null] }),
          resolveItems: async (q) => {
            queries.push(q);
            return q.map((query) => refs[query.basicForm] ?? null);
          },
        }),
      );
      expect(queries).toHaveLength(1);
      expect(queries[0].map((q) => q.basicForm)).toEqual(['雨が降る', '雨', '降る']);
      expect(out[0].item).toEqual(refs['雨が降る']);
      expect(out[0].partItems).toEqual([refs['雨'], refs['降る']]);
      expect(out[1].partItems).toBeUndefined();
    });

    it('keeps only the resolved parts of an expression', async () => {
      const out = await analyzeText(
        '今しかない',
        makeDeps({
          tokenize: async () => [ima, shika, nai],
          findCompounds: async () => ({}),
          findExpressions: async () => ({ しかない: 'しかない' }),
          annotate: async () => ({ accents: [1, null] }),
          resolveItems: async (q) => q.map((query) => (query.basicForm === 'しかない' ? shikanaiRef : null)),
        }),
      );
      expect(out[1].item).toEqual(shikanaiRef);
      expect(out[1].partItems).toBeUndefined();
    });

    it('annotates unmerged and warns when the expression lookup fails', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const error = new Error('boom');
      const out = await analyzeText(
        '今しかない',
        makeDeps({
          tokenize: async () => [ima, shika, nai],
          findCompounds: async () => ({}),
          findExpressions: async () => {
            throw error;
          },
          annotate: async () => ({ accents: [1, null, null] }),
        }),
      );
      expect(warn).toHaveBeenCalledWith('[ippo] expression lookup failed, annotating unmerged', error);
      expect(out.map((t) => t.surface)).toEqual(['今', 'しか', 'ない']);
    });
  });

  describe('item resolution', () => {
    const cat: JpToken = { surface: '猫', basicForm: '猫', reading: 'ネコ', pos: '名詞', posDetail: '一般' };
    const particle: JpToken = { surface: 'を', basicForm: 'を', reading: 'ヲ', pos: '助詞', posDetail: '格助詞' };
    const tokyo: JpToken = { surface: '東京', basicForm: '東京', reading: 'トウキョウ', pos: '名詞', posDetail: '固有名詞' };
    const catRef: ItemRef = { itemId: 'jmdict:1467640', ambiguous: false };

    it('resolves trackable tokens only and attaches the result', async () => {
      const queries: ItemQuery[][] = [];
      const out = await analyzeText(
        '猫を東京',
        makeDeps({
          tokenize: async () => [cat, particle, tokyo],
          findCompounds: async () => ({}),
          annotate: async () => ({ accents: [1, null, null] }),
          resolveItems: async (q) => {
            queries.push(q);
            return [catRef];
          },
        }),
      );
      expect(queries).toEqual([[{ basicForm: '猫', surface: '猫', baseReadings: ['ネコ'] }]]);
      expect(out[0].item).toEqual(catRef);
      expect(out[1].item).toBeUndefined();
      expect(out[2].item).toBeUndefined();
    });

    it('resolves a merged compound once and gives its parts no item', async () => {
      const queries: ItemQuery[][] = [];
      const out = await analyzeText(
        '食肉目の',
        makeDeps({
          resolveItems: async (q) => {
            queries.push(q);
            return [catRef];
          },
        }),
      );
      expect(queries[0].map((q) => q.surface)).toEqual(['食肉目']);
      expect(out[0].item).toEqual(catRef);
      expect(out[0].parts?.every((p) => !('item' in p))).toBe(true);
      expect(out[0].partItems).toBeUndefined();
    });

    it('renders tokens without ids and warns when item resolution fails', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const error = new Error('boom');
      const out = await analyzeText(
        '猫',
        makeDeps({
          tokenize: async () => [cat],
          findCompounds: async () => ({}),
          annotate: async () => ({ accents: [1] }),
          resolveItems: async () => {
            throw error;
          },
        }),
      );
      expect(warn).toHaveBeenCalledWith('[ippo] item resolution failed, annotating without ids', error);
      expect(out[0].item).toBeUndefined();
      expect(out[0].surface).toBe('猫');
    });

    it('sends the base-form readings of an inflected token', async () => {
      const queries: ItemQuery[][] = [];
      const inflected: JpToken = { surface: '飼っ', basicForm: '飼う', reading: 'カッ', pos: '動詞', posDetail: '自立' };
      await analyzeText(
        '飼っ',
        makeDeps({
          tokenize: async () => [inflected],
          findCompounds: async () => ({}),
          annotate: async () => ({ accents: [1] }),
          baseReadings: async () => ['カウ'],
          resolveItems: async (q) => {
            queries.push(q);
            return [catRef];
          },
        }),
      );
      expect(queries[0]).toEqual([{ basicForm: '飼う', surface: '飼っ', baseReadings: ['カウ'] }]);
    });
  });
});

describe('analyzeText with proper names', () => {
  const nameTokens: JpToken[] = [
    { surface: '斧', basicForm: '斧', reading: 'オノ', pos: '名詞', posDetail: '一般' },
    { surface: '乃木', basicForm: '乃木', reading: 'ノギ', pos: '名詞', posDetail: '固有名詞' },
    { surface: 'は', basicForm: 'は', reading: 'ハ', pos: '助詞', posDetail: '係助詞' },
  ];

  it('joins a known name before compounds, reads it from the names dictionary and flags it', async () => {
    const compoundForms: string[][] = [];
    const out = await analyzeText(
      '斧乃木は',
      makeDeps({
        tokenize: async () => nameTokens,
        findNames: async () => ({ 斧乃木: 'おののぎ' }),
        findCompounds: async (forms) => {
          compoundForms.push(forms);
          return {};
        },
        annotate: async (tokens) => ({ accents: tokens.map(() => null) }),
      }),
    );
    expect(out.map((t) => [t.surface, t.reading, t.name])).toEqual([
      ['斧乃木', 'おののぎ', true],
      ['は', 'は', undefined],
    ]);
    expect(compoundForms.flat()).not.toContain('斧乃木');
  });

  it('keeps the split tokens when the names lookup fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = await analyzeText(
      '斧乃木は',
      makeDeps({
        tokenize: async () => nameTokens,
        findNames: async () => {
          throw new Error('names down');
        },
        findCompounds: async () => ({}),
        annotate: async (tokens) => ({ accents: tokens.map(() => null) }),
      }),
    );
    expect(out.map((t) => t.surface)).toEqual(['斧', '乃木', 'は']);
    expect(out[1].name).toBe(true);
  });
});
