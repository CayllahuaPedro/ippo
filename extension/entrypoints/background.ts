import { openDb } from '../src/core/db';
import { handleBackgroundMessage } from '../src/core/backgroundHandlers';
import { API_URL, WEB_ORIGIN } from '../src/core/config';
import { handleCardMessage, type CardMsg } from '../src/core/cards';
import { handleExternalMessage } from '../src/core/session';
import type { Msg } from '../src/core/messages';
import type { DictEntry, PitchMap, PosTagMap } from '../src/core/types';
import { type NameRow, unpackName } from '../src/core/names';
import { assetUrl } from '../src/core/assetUrl';

export default defineBackground(() => {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const getDb = () =>
    (dbPromise ??= openDb().catch((err) => {
      dbPromise = null;
      throw err;
    }));

  const loadAssets = async () => {
    const [entriesRes, pitchRes] = await Promise.all([
      fetch(assetUrl('/dict/jmdict.min.json')),
      fetch(assetUrl('/dict/pitch.json')),
    ]);
    return {
      entries: (await entriesRes.json()) as DictEntry[],
      pitch: (await pitchRes.json()) as PitchMap,
    };
  };

  const loadNames = async () => {
    const res = await fetch(assetUrl('/dict/names.min.json'));
    if (!res.ok) throw new Error(`names.min.json could not be loaded (${res.status})`);
    return ((await res.json()) as NameRow[]).map(unpackName);
  };

  let posTagsPromise: Promise<PosTagMap> | null = null;
  const loadPosTags = () =>
    (posTagsPromise ??= fetch(assetUrl('/dict/pos-tags.json'))
      .then((res) => res.json() as Promise<PosTagMap>)
      .catch((err) => {
        console.warn('[ippo] pos-tags.json no disponible; sigue sin descripciones', err);
        return {};
      }));

  browser.runtime.onMessage.addListener((msg: Msg | CardMsg, _sender, sendResponse) => {
    if (msg.type === 'mine' || msg.type === 'card-status') {
      handleCardMessage(msg, API_URL).then(sendResponse);
      return true;
    }
    getDb()
      .then((db) => handleBackgroundMessage(db, msg, loadAssets, loadPosTags, loadNames))
      .then(sendResponse)
      .catch((err) => {
        console.error('[ippo] background error', err);
        sendResponse({ error: String(err) });
      });
    return true;
  });

  browser.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
    const origin = sender.origin ?? (sender.url ? new URL(sender.url).origin : undefined);
    handleExternalMessage(message, origin, WEB_ORIGIN).then(sendResponse);
    return true;
  });
});
