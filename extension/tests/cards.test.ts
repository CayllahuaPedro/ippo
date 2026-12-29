import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import {
  cardStatus,
  handleCardMessage,
  mineCard,
  mineRequest,
  popupMiner,
  sentenceAround,
  type MineRequest,
} from '../src/core/cards';
import { getSessionToken, saveSessionToken } from '../src/core/session';
import type { DictEntry } from '../src/core/types';

const neko: DictEntry = {
  id: '1467640',
  kanji: ['猫'],
  kana: ['ねこ'],
  forms: ['猫', 'ねこ'],
  common: true,
  senses: [
    { pos: ['n'], gloss: ['cat', 'feline'] },
    { pos: ['n'], gloss: ['shamisen'] },
    { pos: ['n'], gloss: ['geisha'] },
    { pos: ['n'], gloss: ['wheelbarrow'] },
  ],
};

const source = {
  kind: 'youtube' as const,
  title: 'Cats of Tokyo',
  url: 'https://www.youtube.com/watch?v=abc',
  position: '83',
};

const request: MineRequest = mineRequest(neko, { word: '猫', reading: 'ねこ' }, { accentPos: 1, sentence: '猫が好きです', translation: 'I like cats' }, source);

const card = {
  id: 'c1',
  itemId: 'jmdict:1467640',
  word: '猫',
  reading: 'ねこ',
  gloss: 'cat',
  sentence: '猫が好きです',
  source,
  createdAt: '2026-12-14T10:00:00.000Z',
};

const bare = { accentPos: null, sentence: '' };

describe('mineRequest', () => {
  it('takes the dictionary form\'s reading when the text has the word inflected', () => {
    const taberu: DictEntry = { ...neko, kanji: ['食べる'], kana: ['たべる'] };
    expect(mineRequest(taberu, { word: '食べる', reading: 'タベ' }, bare, source).reading).toBe('たべる');
  });

  it('names the entry the learner saw and snapshots its first glosses', () => {
    expect(request).toEqual({
      itemId: 'jmdict:1467640',
      ambiguous: false,
      word: '猫',
      reading: 'ねこ',
      gloss: 'cat, feline; shamisen; geisha',
      sentence: '猫が好きです',
      pitchAccent: 1,
      sentenceRuby: null,
      translation: 'I like cats',
      source,
    });
  });

  it('writes the tokenizer\'s katakana reading in hiragana', () => {
    expect(mineRequest(neko, { word: '猫', reading: 'ネコ' }, bare, source).reading).toBe('ねこ');
  });

  it("falls back to the entry's first kana when the token has no reading", () => {
    expect(mineRequest(neko, { word: '猫' }, bare, source).reading).toBe('ねこ');
  });
});

describe('mineCard', () => {
  beforeEach(() => fakeBrowser.reset());

  it('posts the card with the stored token as a bearer', async () => {
    await saveSessionToken('tok-1');
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      expect(req.url).toBe('http://api.test/api/cards');
      expect(req.method).toBe('POST');
      expect(req.headers.get('authorization')).toBe('Bearer tok-1');
      expect(await req.json()).toEqual(request);
      return Response.json({ card }, { status: 201 });
    });
    expect(await mineCard('http://api.test', request, fetch)).toBe('mined');
  });

  it('treats a word already in the deck as mined', async () => {
    await saveSessionToken('tok-1');
    const fetch = vi.fn(async () => Response.json({ card }, { status: 200 }));
    expect(await mineCard('http://api.test', request, fetch)).toBe('mined');
  });

  it('is signed out without a token, and forgets a rejected one', async () => {
    const fetch = vi.fn(async () => Response.json({ error: 'unauthorized' }, { status: 401 }));
    expect(await mineCard('http://api.test', request, fetch)).toBe('signed-out');
    expect(fetch).not.toHaveBeenCalled();

    await saveSessionToken('revoked');
    expect(await mineCard('http://api.test', request, fetch)).toBe('signed-out');
    expect(await getSessionToken()).toBeNull();
  });

  it('fails when the server cannot be reached or refuses', async () => {
    await saveSessionToken('tok-1');
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const broken = vi.fn(async () => Response.json({}, { status: 500 }));
    expect(await mineCard('http://api.test', request, offline)).toBe('failed');
    expect(await mineCard('http://api.test', request, broken)).toBe('failed');
  });
});

describe('cardStatus', () => {
  beforeEach(() => fakeBrowser.reset());

  it('asks for the card of this item', async () => {
    await saveSessionToken('tok-1');
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(new Request(input, init).url);
      expect(url.pathname).toBe('/api/cards');
      expect(url.searchParams.get('itemId')).toBe('jmdict:1467640');
      return Response.json({ cards: [card] });
    });
    expect(await cardStatus('http://api.test', 'jmdict:1467640', fetch)).toBe('mined');
  });

  it('is idle when the word is not in the deck or the server is unreachable', async () => {
    await saveSessionToken('tok-1');
    const empty = vi.fn(async () => Response.json({ cards: [] }));
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await cardStatus('http://api.test', 'jmdict:1', empty)).toBe('idle');
    expect(await cardStatus('http://api.test', 'jmdict:1', offline)).toBe('idle');
  });

  it('is signed out without a token', async () => {
    expect(await cardStatus('http://api.test', 'jmdict:1', vi.fn())).toBe('signed-out');
  });
});

describe('handleCardMessage', () => {
  beforeEach(() => fakeBrowser.reset());

  it('answers both card messages with a state', async () => {
    expect(await handleCardMessage({ type: 'mine', request }, 'http://api.test')).toEqual({
      state: 'signed-out',
    });
    expect(await handleCardMessage({ type: 'card-status', itemId: 'jmdict:1' }, 'http://api.test')).toEqual({
      state: 'signed-out',
    });
  });
});

describe('popupMiner', () => {
  it('asks the background for the status and to mine, and survives a failed message', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ state: 'idle' })
      .mockResolvedValueOnce({ state: 'mined' })
      .mockRejectedValueOnce(new Error('context invalidated'));
    const miner = popupMiner(send, request);

    expect(await miner.status()).toBe('idle');
    expect(await miner.mine()).toBe('mined');
    expect(await miner.mine()).toBe('failed');
    expect(send).toHaveBeenNthCalledWith(1, { type: 'card-status', itemId: 'jmdict:1467640' });
    expect(send).toHaveBeenNthCalledWith(2, { type: 'mine', request });
  });
});

describe('popupMiner with an analyser', () => {
  const token = (surface: string, ruby: string | null) =>
    ({ surface, ruby, pattern: 'unknown', basicForm: surface }) as const;

  it('adds the furigana of the sentence when mining', async () => {
    const send = vi.fn(async () => ({ state: 'mined' as const }));
    await popupMiner(send, request, async () => [token('猫', 'ねこ'), token('が', null), token('好き', 'すき'), token('です', null)]).mine();
    expect(send).toHaveBeenCalledWith({
      type: 'mine',
      request: {
        ...request,
        sentenceRuby: [{ base: '猫', reading: 'ねこ' }, { base: 'が' }, { base: '好', reading: 'す' }, { base: 'きです' }],
      },
    });
  });

  it('mines without furigana when the analysis fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const send = vi.fn(async () => ({ state: 'mined' as const }));
    const miner = popupMiner(send, request, async () => {
      throw new Error('no tokenizer');
    });
    expect(await miner.mine()).toBe('mined');
    expect(send).toHaveBeenCalledWith({ type: 'mine', request });
  });
});

describe('sentenceAround', () => {
  it('keeps the sentence that holds the word', () => {
    expect(sentenceAround('雨が降った。猫が好きです！それだけ。', '猫')).toBe('猫が好きです！');
  });

  it('returns the whole text when there is no sentence end', () => {
    expect(sentenceAround('  猫が好き  ', '猫')).toBe('猫が好き');
  });

  it('caps a very long run of text', () => {
    expect(sentenceAround('あ'.repeat(2000), 'あ').length).toBeLessThanOrEqual(300);
  });
});
