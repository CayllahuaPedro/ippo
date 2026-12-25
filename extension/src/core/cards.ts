import { createApiClient } from './api';
import { itemRefFromEntry } from './item';
import { katakanaToHiragana } from './kana';
import { type RubySegment, sentenceRuby } from './ruby';
import type { RenderToken } from './annotate';
import { clearSessionToken, getSessionToken } from './session';
import type { DictEntry } from './types';

export type MineState = 'checking' | 'idle' | 'saving' | 'mined' | 'signed-out' | 'failed';

export interface CardSource {
  kind: 'youtube' | 'netflix' | 'web' | 'epub';
  title: string;
  url: string;
  position: string | null;
}

export interface MineRequest {
  itemId: string;
  ambiguous: boolean;
  word: string;
  reading: string;
  gloss: string;
  sentence: string;
  pitchAccent: number | null;
  sentenceRuby: RubySegment[] | null;
  translation: string;
  source: CardSource;
}

/** What the page knows about the word beyond its dictionary entry. */
export interface MineContext {
  accentPos: number | null;
  sentence: string;
  translation?: string | null;
}

export interface PopupMiner {
  status(): Promise<MineState>;
  mine(): Promise<MineState>;
}

export type CardMsg =
  | { type: 'mine'; request: MineRequest }
  | { type: 'card-status'; itemId: string };

const GLOSS_SENSES = 3;
const MAX_SENTENCE = 300;
const SENTENCE_END = /[。！？!?\n]/;

/** The dictionary form's reading: the token's own belongs to the inflected form (食べ, not 食べる). */
function readingOf(entry: DictEntry, tokenReading: string | undefined): string {
  const reading = tokenReading && katakanaToHiragana(tokenReading);
  return entry.kana.find((kana) => katakanaToHiragana(kana) === reading) ?? entry.kana[0] ?? reading ?? '';
}

export function mineRequest(
  entry: DictEntry,
  word: { word: string; reading?: string },
  { accentPos, sentence, translation }: MineContext,
  source: CardSource,
): MineRequest {
  return {
    ...itemRefFromEntry(entry),
    word: word.word,
    reading: readingOf(entry, word.reading),
    gloss: entry.senses
      .slice(0, GLOSS_SENSES)
      .map((s) => s.gloss.join(', '))
      .join('; '),
    sentence: sentence.trim(),
    pitchAccent: accentPos,
    sentenceRuby: null,
    translation: translation?.trim() ?? '',
    source,
  };
}

const isUnauthorized = (response: { status: number }) => response.status === 401;

async function authorizedClient(apiUrl: string, fetch?: typeof globalThis.fetch) {
  const token = await getSessionToken();
  if (!token) return null;
  return createApiClient(apiUrl, fetch ? { fetch } : undefined, async () => token);
}

export async function mineCard(
  apiUrl: string,
  request: MineRequest,
  fetch?: typeof globalThis.fetch,
): Promise<MineState> {
  const client = await authorizedClient(apiUrl, fetch);
  if (!client) return 'signed-out';
  try {
    const response = await client.cards.$post({ json: request });
    if (isUnauthorized(response)) {
      await clearSessionToken();
      return 'signed-out';
    }
    return response.ok ? 'mined' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function cardStatus(
  apiUrl: string,
  itemId: string,
  fetch?: typeof globalThis.fetch,
): Promise<MineState> {
  const client = await authorizedClient(apiUrl, fetch);
  if (!client) return 'signed-out';
  try {
    const response = await client.cards.$get({ query: { itemId } });
    if (isUnauthorized(response)) return 'signed-out';
    if (!response.ok) return 'idle';
    const { cards } = await response.json();
    return cards.length > 0 ? 'mined' : 'idle';
  } catch {
    return 'idle';
  }
}

export async function handleCardMessage(msg: CardMsg, apiUrl: string): Promise<{ state: MineState }> {
  const state =
    msg.type === 'mine' ? await mineCard(apiUrl, msg.request) : await cardStatus(apiUrl, msg.itemId);
  return { state };
}

export function popupMiner(
  send: (msg: CardMsg) => Promise<{ state: MineState }>,
  request: MineRequest,
  analyze?: (text: string) => Promise<RenderToken[]>,
): PopupMiner {
  const withRuby = async (): Promise<MineRequest> => {
    if (!analyze || !request.sentence) return request;
    try {
      return { ...request, sentenceRuby: sentenceRuby(await analyze(request.sentence)) };
    } catch (error) {
      console.warn('[ippo] no furigana for this sentence, mining without it', error);
      return request;
    }
  };
  const ask = async (msg: CardMsg, fallback: MineState) => {
    try {
      return (await send(msg)).state;
    } catch (error) {
      console.warn('[ippo] card request failed', error);
      return fallback;
    }
  };
  return {
    status: () => ask({ type: 'card-status', itemId: request.itemId }, 'idle'),
    mine: async () => ask({ type: 'mine', request: await withRuby() }, 'failed'),
  };
}

export function sentenceAround(text: string, word: string): string {
  const at = Math.max(0, text.indexOf(word));
  let start = at;
  while (start > 0 && !SENTENCE_END.test(text[start - 1])) start--;
  let end = at + word.length;
  while (end < text.length && !SENTENCE_END.test(text[end - 1] ?? '')) end++;
  const sentence = text.slice(start, end).trim();
  if (sentence.length <= MAX_SENTENCE) return sentence;
  const from = Math.max(0, at - start - MAX_SENTENCE / 2);
  return sentence.slice(from, from + MAX_SENTENCE);
}
