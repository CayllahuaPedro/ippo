import { watchSettings } from '../src/core/settings';
import { nativeCaptionsHider } from '../src/surfaces/nativeCaptions';
import {
  currentMovieId,
  isFromNetflix,
  NATIVE_CAPTIONS_CSS,
  PLAYER_SELECTOR,
  VIDEO_SELECTOR,
  watchUrl,
} from '../src/surfaces/netflix/adapter';
import { NetflixSession } from '../src/surfaces/netflix/session';
import { initialSettings, mountSubtitles, playCues } from '../src/surfaces/subtitleStage';

const TICK_MS = 500;

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { credentials: 'omit' });
  if (!response.ok) throw new Error(`subtitle request failed with ${response.status}`);
  return response.text();
}

export default defineContentScript({
  matches: ['*://www.netflix.com/*'],
  async main(ctx) {
    let settings = await initialSettings();
    let video: HTMLVideoElement | null = null;

    const session: NetflixSession = new NetflixSession(
      {
        fetchText,
        send: (message) => window.postMessage(message, location.origin),
        mount: () => {
          const player = document.querySelector<HTMLElement>(PLAYER_SELECTOR);
          const element = document.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
          if (!player || !element) return null;
          video = element;
          const overlay = mountSubtitles({
            player,
            video: element,
            overlay: { zIndex: 100 },
            pauseEnabled: () => settings.pauseOnLookup,
            source: () => ({
              kind: 'netflix',
              title: session.playing?.title ?? document.title.replace(/ [-|] Netflix$/, ''),
              url: session.playing ? watchUrl(session.playing.movieId) : location.href,
              position: String(Math.floor(element.currentTime)),
            }),
          });
          return {
            overlay,
            alive: () => overlay.connected && document.querySelector(VIDEO_SELECTOR) === element,
          };
        },
        attach: (overlay, primary, secondary) => {
          if (!video) throw new Error('the player video element is gone');
          return playCues(video, overlay, primary, secondary);
        },
        setNativeHidden: nativeCaptionsHider(NATIVE_CAPTIONS_CSS),
      },
      settings,
    );

    ctx.addEventListener(window, 'message', (event) => {
      if (event.source === window && isFromNetflix(event.data)) session.onMessage(event.data);
    });
    const unwatchSettings = watchSettings((next) => {
      settings = next;
      session.onSettings(next);
    });
    const tick = () => session.tick(currentMovieId(document, location.pathname));
    ctx.setInterval(tick, TICK_MS);
    ctx.onInvalidated(() => {
      unwatchSettings();
      session.teardown();
    });
    tick();
  },
});
