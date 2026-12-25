import { assetUrl } from '../src/core/assetUrl';
import { parseParts } from '../src/core/compounds';
import { analyzeText } from '../src/core/analyze';
import type { NameCandidate } from '../src/core/properNames';
import {
  mineRequest,
  popupMiner,
  sentenceAround,
  type CardMsg,
  type MineState,
} from '../src/core/cards';
import type { ItemQuery } from '../src/core/item';
import { baseReadings, initTokenizer, tokenize } from '../src/core/tokenizer';
import {
  findJapaneseTextNodes,
  parseTextNode,
  revertPage,
  injectStyles,
} from '../src/surfaces/webText';
import { DictPopup } from '../src/ui/DictPopup';
import { FONTS_CSS_PATH } from '../src/ui/theme';
import {
  isErrorResult,
  type Msg,
  type AnnotateResult,
  type ErrorResult,
  type FindCompoundsResult,
  type FindExpressionsResult,
  type FindNamesResult,
  type LookupResult,
  type ResolveItemsResult,
  type TokenQuery,
} from '../src/core/messages';

export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    let popup: DictPopup | null = null;
    const getPopup = () => (popup ??= new DictPopup());

    const annotate = async (tokens: TokenQuery[]): Promise<AnnotateResult> => {
      const res = (await browser.runtime.sendMessage({ type: 'annotate', tokens })) as
        | AnnotateResult
        | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res;
    };

    const findCompounds = async (forms: string[]) => {
      const res = (await browser.runtime.sendMessage({ type: 'find-compounds', forms })) as
        | FindCompoundsResult
        | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res.found;
    };

    const findExpressions = async (forms: string[]) => {
      const res = (await browser.runtime.sendMessage({ type: 'find-expressions', forms })) as
        | FindExpressionsResult
        | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res.found;
    };

    const findNames = async (candidates: NameCandidate[]) => {
      const res = (await browser.runtime.sendMessage({ type: 'find-names', candidates })) as
        | FindNamesResult
        | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res.found;
    };

    const resolveItems = async (tokens: ItemQuery[]) => {
      const res = (await browser.runtime.sendMessage({ type: 'resolve-items', tokens })) as
        | ResolveItemsResult
        | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res.items;
    };

    const analyze = (text: string) =>
      analyzeText(text, { tokenize, findCompounds, findExpressions, findNames, annotate, baseReadings, resolveItems });

    const sendCard = async (msg: CardMsg) => {
      const res = (await browser.runtime.sendMessage(msg)) as { state: MineState } | ErrorResult;
      if (isErrorResult(res)) throw new Error(res.error);
      return res;
    };

    async function parsePage() {
      injectStyles(assetUrl(FONTS_CSS_PATH));
      await initTokenizer(assetUrl('/kuromoji/'));
      for (const node of findJapaneseTextNodes(document.body)) {
        try {
          await parseTextNode(node, analyze);
        } catch (err) {
          console.warn('[ippo] nodo falló, se omite', err);
        }
      }
    }

    document.addEventListener('click', async (ev) => {
      if ((ev.target as Element).closest?.('.mjp-popup-host')) return;
      const el = (ev.target as Element).closest?.('.mjp-token') as HTMLElement | null;
      if (!el) {
        popup?.hide();
        return;
      }
      ev.preventDefault();
      ev.stopPropagation();
      const {
        mjpSurface: surface = '',
        mjpBasicForm: basicForm = surface,
        mjpReading: reading,
      } = el.dataset;
      const parts = parseParts(el.dataset.mjpParts);
      try {
        const res = (await browser.runtime.sendMessage({
          type: 'lookup',
          basicForm,
          surface,
          reading,
          parts,
        })) as LookupResult | ErrorResult;
        if (isErrorResult(res)) {
          console.warn('[ippo] lookup falló', res.error);
          return;
        }
        const entries = res.entries ?? [];
        const context = el.closest('.mjp-parsed')?.textContent ?? surface;
        const miner =
          entries[0] &&
          popupMiner(
            sendCard,
            mineRequest(
              entries[0],
              { word: basicForm, reading },
              { accentPos: res.accentPos, sentence: sentenceAround(context, surface) },
              { kind: 'web', title: document.title, url: location.href, position: null },
            ),
            analyze,
          );
        getPopup().show(
          el.getBoundingClientRect(),
          {
            word: basicForm,
            reading,
            accentPos: res.accentPos,
            entries,
            posTags: res.posTags,
            parts: res.parts,
            names: res.names,
            ...(el.dataset.mjpName !== undefined && { name: true as const }),
          },
          'below',
          miner,
        );
      } catch (err) {
        console.warn('[ippo] lookup falló', err);
      }
    });

    browser.runtime.onMessage.addListener((msg: Msg, _sender, sendResponse) => {
      if (msg.type === 'parse-page') {
        parsePage()
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ error: String(err) }));
        return true;
      }
      if (msg.type === 'revert-page') {
        revertPage(document.body);
        popup?.hide();
        sendResponse({ ok: true });
      }
    });
  },
});
