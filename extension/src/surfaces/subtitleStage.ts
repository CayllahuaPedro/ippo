import { assetUrl } from '../core/assetUrl';
import { analyzeText } from '../core/analyze';
import { mineRequest, popupMiner, type CardMsg, type CardSource, type MineState } from '../core/cards';
import type { Cue } from '../core/cues';
import type { ItemQuery } from '../core/item';
import {
  isErrorResult,
  type AnnotateResult,
  type ErrorResult,
  type FindCompoundsResult,
  type FindExpressionsResult,
  type FindNamesResult,
  type LookupResult,
  type ResolveItemsResult,
  type TokenQuery,
} from '../core/messages';
import type { NameCandidate } from '../core/properNames';
import { DEFAULT_SETTINGS, getSettings, type Settings } from '../core/settings';
import { baseReadings, initTokenizer, tokenize } from '../core/tokenizer';
import { SubtitleOverlay, type SubtitleOverlayOptions, type WordRef } from '../ui/SubtitleOverlay';
import { syncOverlay } from '../ui/SubtitleOverlay/sync';
import { CueAnnotator, createEngineReady } from './youtube/cueAnnotator';
import { WordLookup } from './youtube/wordLookup';

/** What every video site shares: the overlay on its player, wired to the dictionary and mining. */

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

export interface Stage {
  player: HTMLElement;
  video: HTMLVideoElement;
  overlay: SubtitleOverlayOptions;
  pauseEnabled(): boolean;
  /** Read when a word is clicked, since the title can change under the overlay. */
  source(): CardSource;
}

export function mountSubtitles({ player, video, overlay, pauseEnabled, source }: Stage): SubtitleOverlay {
  const wordLookup = new WordLookup({
    container: player,
    video,
    lookup,
    pauseEnabled,
    miner: (word, entry, context) =>
      popupMiner(
        sendCard,
        mineRequest(entry, { word: word.basicForm, reading: word.reading }, context, source()),
        analyze,
      ),
  });
  return new SubtitleOverlay(player, {
    ...overlay,
    onWordClick: (word, anchor, line) => void wordLookup.open(word, anchor, line),
    onSuppressed: () => wordLookup.close(),
    onDestroy: () => wordLookup.dispose(),
  });
}

/** Plays the cues on the overlay, colouring words as the tokenizer gets to them. */
export function playCues(video: HTMLVideoElement, overlay: SubtitleOverlay, primary: Cue[], secondary: Cue[]): () => void {
  const annotator = new CueAnnotator({ ready: engineReady, analyze });
  annotator.prepare(primary.map((cue) => cue.text));
  const detach = syncOverlay(video, overlay, primary, secondary, annotator);
  return () => {
    detach();
    annotator.dispose();
  };
}

export async function initialSettings(): Promise<Settings> {
  try {
    return await getSettings();
  } catch (error) {
    console.warn('[ippo] could not read settings, using defaults', error);
    return DEFAULT_SETTINGS;
  }
}
