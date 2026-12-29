import { assetUrl } from '../src/core/assetUrl';
import {
  isErrorResult,
  type AnnotateResult,
  type FindCompoundsResult,
  type FindExpressionsResult,
  type FindNamesResult,
  type ErrorResult,
  type LookupResult,
  type ResolveItemsResult,
  type TokenQuery,
} from '../src/core/messages';
import { analyzeText } from '../src/core/analyze';
import type { NameCandidate } from '../src/core/properNames';
import { mineRequest, popupMiner, type CardMsg, type MineState } from '../src/core/cards';
import type { ItemQuery } from '../src/core/item';
import { baseReadings, initTokenizer, tokenize } from '../src/core/tokenizer';
import { DEFAULT_SETTINGS, getSettings, watchSettings, type Settings } from '../src/core/settings';
import { isToIsolated, watchVideoId } from '../src/surfaces/youtube/bridge';
import { setNativeHidden } from '../src/surfaces/youtube/page';
import { CueAnnotator, createEngineReady } from '../src/surfaces/youtube/cueAnnotator';
import { YoutubeSession } from '../src/surfaces/youtube/session';
import { WordLookup } from '../src/surfaces/youtube/wordLookup';
import { SubtitleOverlay, type WordRef } from '../src/ui/SubtitleOverlay';
import { syncOverlay } from '../src/ui/SubtitleOverlay/sync';

const PLAYER_SELECTOR = '#movie_player';
const VIDEO_SELECTOR = '#movie_player video';
const OVERLAY_OPTIONS = { controlsHiddenClass: 'ytp-autohide', suppressedClass: 'ad-showing' };

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error(`timedtext request failed with ${response.status}`);
  return response.text();
}

async function send<T>(message: object): Promise<T> {
  const res = (await browser.runtime.sendMessage(message)) as T | ErrorResult;
  if (isErrorResult(res)) throw new Error(res.error);
  return res;
}

const engineReady = createEngineReady(
  async () => {
    await send({ type: 'ensure-imported' });
  },
  () => initTokenizer(assetUrl('/kuromoji/')),
);

const annotate = (tokens: TokenQuery[]) => send<AnnotateResult>({ type: 'annotate', tokens });
const findCompounds = async (forms: string[]) =>
  (await send<FindCompoundsResult>({ type: 'find-compounds', forms })).found;
const findExpressions = async (forms: string[]) =>
  (await send<FindExpressionsResult>({ type: 'find-expressions', forms })).found;
const findNames = async (candidates: NameCandidate[]) =>
  (await send<FindNamesResult>({ type: 'find-names', candidates })).found;
const resolveItems = async (tokens: ItemQuery[]) =>
  (await send<ResolveItemsResult>({ type: 'resolve-items', tokens })).items;
const analyze = (text: string) =>
  analyzeText(text, { tokenize, findCompounds, findExpressions, findNames, annotate, baseReadings, resolveItems });
const lookup = (word: WordRef) => send<LookupResult>({ type: 'lookup', ...word });
const sendCard = (msg: CardMsg) => send<{ state: MineState }>(msg);

function videoTitle(): string {
  return (
    document.querySelector('#title h1')?.textContent?.trim() ||
    document.title.replace(/ - YouTube$/, '')
  );
}

function videoUrl(): string {
  const id = new URL(location.href).searchParams.get('v');
  return id ? `https://www.youtube.com/watch?v=${id}` : location.href;
}

async function initialSettings(): Promise<Settings> {
  try {
    return await getSettings();
  } catch (error) {
    console.warn('[ippo] could not read settings, using defaults', error);
    return DEFAULT_SETTINGS;
  }
}

export default defineContentScript({
  matches: ['*://www.youtube.com/*'],
  async main(ctx) {
    let currentSettings = await initialSettings();
    const session = new YoutubeSession(
      {
        fetchText,
        send: (msg) => window.postMessage(msg, location.origin),
        mountOverlay: () => {
          const player = document.querySelector<HTMLElement>(PLAYER_SELECTOR);
          if (!player || !document.querySelector(VIDEO_SELECTOR)) return null;
          const video = document.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
          if (!video) return null;
          const wordLookup = new WordLookup({
            container: player,
            video,
            lookup,
            pauseEnabled: () => currentSettings.pauseOnLookup,
            miner: (word, entry, context) =>
              popupMiner(
                sendCard,
                mineRequest(entry, { word: word.basicForm, reading: word.reading }, context, {
                  kind: 'youtube',
                  title: videoTitle(),
                  url: videoUrl(),
                  position: String(Math.floor(video.currentTime)),
                }),
                analyze,
              ),
          });
          return new SubtitleOverlay(player, {
            ...OVERLAY_OPTIONS,
            onWordClick: (word, anchor, line) => void wordLookup.open(word, anchor, line),
            onSuppressed: () => wordLookup.close(),
            onDestroy: () => wordLookup.dispose(),
          });
        },
        attach: (overlay, primary, secondary) => {
          const video = document.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
          if (!video) throw new Error('the player video element is gone');
          const annotator = new CueAnnotator({ ready: engineReady, analyze });
          annotator.prepare(primary.map((cue) => cue.text));
          const detach = syncOverlay(video, overlay, primary, secondary, annotator);
          return () => {
            detach();
            annotator.dispose();
          };
        },
        setNativeHidden,
      },
      currentSettings,
    );

    ctx.addEventListener(window, 'message', (event) => {
      if (event.source !== window || !isToIsolated(event.data)) return;
      session.onMessage(event.data).catch((error) => console.warn('[ippo] bridge message failed', error));
    });
    const unwatchSettings = watchSettings((settings) => {
      currentSettings = settings;
      session.onSettings(settings).catch((error) => console.warn('[ippo] settings update failed', error));
    });
    const navigate = () => session.onNavigate(watchVideoId(location.href));
    ctx.addEventListener(document, 'yt-navigate-start', () => session.onNavigate(null));
    ctx.addEventListener(document, 'yt-navigate-finish', navigate);
    ctx.onInvalidated(() => {
      unwatchSettings();
      session.teardown();
    });
    navigate();
  },
});
