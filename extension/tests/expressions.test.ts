import { describe, it, expect } from 'vitest';
import { expressionCandidates, mergeExpressions } from '../src/core/expressions';
import type { JpToken } from '../src/core/tokenizer';

const tk = (
  surface: string,
  pos: string,
  posDetail: string,
  reading?: string,
  basicForm = surface,
): JpToken => ({ surface, basicForm, pos, posDetail, reading });

const ima = tk('今', '名詞', '副詞可能', 'イマ');
const shika = tk('しか', '助詞', '係助詞', 'シカ');
const nai = tk('ない', '助動詞', '*', 'ナイ');
const nakat = tk('なかっ', '助動詞', '*', 'ナカッ', 'ない');
const ta = tk('た', '助動詞', '*', 'タ');

describe('expressionCandidates', () => {
  it('keys each window by the leading surfaces plus the basic form of its last token', () => {
    const candidates = expressionCandidates([shika, nakat, ta]);
    expect(candidates).toContain('しかない');
    expect(candidates).not.toContain('しかなかっ');
  });

  it('skips windows made only of nouns', () => {
    expect(expressionCandidates([tk('食肉', '名詞', '一般'), tk('目', '名詞', '接尾')])).toEqual([]);
  });

  it('skips windows made only of particles', () => {
    expect(expressionCandidates([tk('に', '助詞', '格助詞'), tk('は', '助詞', '係助詞')])).toEqual([]);
  });

  it('spans at most four tokens', () => {
    const tokens = ['か', 'も', 'しれ', 'ない', 'よ'].map((s) => tk(s, '助動詞', '*'));
    expect(expressionCandidates(tokens)).toContain('かもしれない');
    expect(expressionCandidates(tokens)).not.toContain('かもしれないよ');
  });
});

describe('mergeExpressions', () => {
  it('merges しかない into one trackable expression with its parts', () => {
    const merged = mergeExpressions([ima, shika, nai], { しかない: 'しかない' });
    expect(merged.map((t) => t.surface)).toEqual(['今', 'しかない']);
    expect(merged[1]).toEqual({
      surface: 'しかない',
      basicForm: 'しかない',
      reading: 'シカナイ',
      pos: '連語',
      posDetail: '*',
      parts: [
        { surface: 'しか', basicForm: 'しか', reading: 'シカ' },
        { surface: 'ない', basicForm: 'ない', reading: 'ナイ' },
      ],
      partTokens: [shika, nai],
    });
  });

  it('keeps the inflected surface and the dictionary basic form', () => {
    const merged = mergeExpressions([shika, nakat, ta], { しかない: 'しかない' });
    expect(merged.map((t) => [t.surface, t.basicForm])).toEqual([
      ['しかなかっ', 'しかない'],
      ['た', 'た'],
    ]);
    expect(merged[0].reading).toBe('シカナカッ');
  });

  it('falls back to the dictionary reading when a part has no reading', () => {
    const merged = mergeExpressions([tk('しか', '助詞', '係助詞'), nai], { しかない: 'しかない' });
    expect(merged[0].reading).toBe('シカナイ');
  });

  it('prefers the longest window', () => {
    const tokens = ['か', 'も', 'しれ', 'ない'].map((s) => tk(s, '助動詞', '*'));
    const merged = mergeExpressions(tokens, { かも: 'かも', かもしれない: 'かもしれない' });
    expect(merged.map((t) => t.surface)).toEqual(['かもしれない']);
  });

  it('leaves tokens untouched when nothing is found', () => {
    expect(mergeExpressions([ima, shika, nai], {})).toEqual([ima, shika, nai]);
  });
});
