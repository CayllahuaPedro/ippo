import { openDb } from '../src/core/db';
import { handleBackgroundMessage } from '../src/core/backgroundHandlers';
import { WEB_ORIGIN } from '../src/core/config';
import { handleExternalMessage } from '../src/core/session';
import type { Msg } from '../src/core/messages';
import type { DictEntry, PitchMap, PosTagMap } from '../src/core/types';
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

  let posTagsPromise: Promise<PosTagMap> | null = null;
  const loadPosTags = () =>
    (posTagsPromise ??= fetch(assetUrl('/dict/pos-tags.json'))
      .then((res) => res.json() as Promise<PosTagMap>)
      .catch((err) => {
        console.warn('[ippo] pos-tags.json no disponible; sigue sin descripciones', err);
        return {};
      }));

  browser.runtime.onMessage.addListener((msg: Msg, _sender, sendResponse) => {
    getDb()
      .then((db) => handleBackgroundMessage(db, msg, loadAssets, loadPosTags))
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
