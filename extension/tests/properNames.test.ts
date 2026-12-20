import { describe, it, expect } from 'vitest';
import { bookNameReading, mergeNames, nameCandidates } from '../src/core/properNames';
import type { JpToken } from '../src/core/tokenizer';

const tk = (surface: string, posDetail: string, reading?: string, pos = '名詞'): JpToken => ({
  surface,
  basicForm: surface,
  pos,
  posDetail,
  reading,
});

// How kuromoji splits 斧乃木余接は and 阿良々木暦が, names it doesn't know.
const ononoki = [tk('斧', '一般', 'オノ'), tk('乃木', '固有名詞', 'ノギ'), tk('余', '接尾', 'ヨ'), tk('接', 'サ変接続', 'セッ'), tk('は', '係助詞', 'ハ', '助詞')];
const araragi = [tk('阿良', '固有名詞', 'アラ'), tk('々', '一般', '々'), tk('木', '一般', 'キ'), tk('暦', '接尾', 'レキ'), tk('が', '格助詞', 'ガ', '助詞')];

describe('nameCandidates', () => {
  it('proposes runs of nouns that hold a proper noun, with their joined reading', () => {
    const forms = nameCandidates(ononoki);
    expect(forms).toContainEqual({ form: '斧乃木', reading: 'オノノギ' });
    expect(forms).toContainEqual({ form: '斧乃木余接', reading: 'オノノギヨセッ' });
    expect(forms.map((c) => c.form)).not.toContain('余接');
  });

  it('lets the iteration mark 々 join a name, leaving the reading unknown', () => {
    expect(nameCandidates(araragi)).toContainEqual({ form: '阿良々木' });
  });

  it('proposes nothing without a proper noun, or across a particle', () => {
    expect(nameCandidates([tk('食肉', '一般'), tk('目', '接尾')])).toEqual([]);
    expect(nameCandidates([tk('乃木', '固有名詞'), tk('の', '連体化', 'ノ', '助詞'), tk('家', '一般')])).toEqual([]);
  });

  it('proposes nothing written only in kana', () => {
    expect(nameCandidates([tk('ひ', '固有名詞'), tk('たぎ', '一般')])).toEqual([]);
  });
});

describe('mergeNames', () => {
  it('joins the longest run the name dictionary knows into one proper noun with its reading', () => {
    const merged = mergeNames(ononoki, { 斧乃木: 'おののぎ' });
    expect(merged.map((t) => t.surface)).toEqual(['斧乃木', '余', '接', 'は']);
    expect(merged[0]).toEqual({ surface: '斧乃木', basicForm: '斧乃木', reading: 'オノノギ', pos: '名詞', posDetail: '固有名詞' });
  });

  it('prefers the longer name when both are known', () => {
    const merged = mergeNames(araragi, { 阿良々木: 'あららぎ', 阿良々木暦: 'あららぎこよみ' });
    expect(merged.map((t) => t.surface)).toEqual(['阿良々木暦', 'が']);
  });

  it('leaves the tokens alone when no name is found', () => {
    expect(mergeNames(ononoki, {})).toEqual(ononoki);
  });
});

describe('bookNameReading', () => {
  const book = { 斧乃木: 'おののぎ', 余接: 'よつぎ', 余: 'あまり' };

  it('reads a form that is one ruby base', () => {
    expect(bookNameReading('余接', book)).toBe('よつぎ');
  });

  it('reads a form made of adjacent ruby bases', () => {
    expect(bookNameReading('斧乃木余接', book)).toBe('おののぎよつぎ');
  });

  it('prefers the longest base at each step', () => {
    expect(bookNameReading('余接余接', book)).toBe('よつぎよつぎ');
  });

  it('returns undefined when part of the form has no ruby', () => {
    expect(bookNameReading('斧乃木さん', book)).toBeUndefined();
    expect(bookNameReading('乃木', book)).toBeUndefined();
    expect(bookNameReading('余接', {})).toBeUndefined();
  });
});
