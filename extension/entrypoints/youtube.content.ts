import { watchSettings } from '../src/core/settings';
import { initialSettings, mountSubtitles, playCues } from '../src/surfaces/subtitleStage';
import { isToIsolated, watchVideoId } from '../src/surfaces/youtube/bridge';
import { setNativeHidden } from '../src/surfaces/youtube/page';
import { YoutubeSession } from '../src/surfaces/youtube/session';

const PLAYER_SELECTOR = '#movie_player';
const VIDEO_SELECTOR = '#movie_player video';
const OVERLAY_OPTIONS = { controlsHiddenClass: 'ytp-autohide', suppressedClass: 'ad-showing' };

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error(`timedtext request failed with ${response.status}`);
  return response.text();
}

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
          if (!player) return null;
          const video = document.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
          if (!video) return null;
          return mountSubtitles({
            player,
            video,
            overlay: OVERLAY_OPTIONS,
            pauseEnabled: () => currentSettings.pauseOnLookup,
            source: () => ({
              kind: 'youtube',
              title: videoTitle(),
              url: videoUrl(),
              position: String(Math.floor(video.currentTime)),
            }),
          });
        },
        attach: (overlay, primary, secondary) => {
          const video = document.querySelector<HTMLVideoElement>(VIDEO_SELECTOR);
          if (!video) throw new Error('the player video element is gone');
          return playCues(video, overlay, primary, secondary);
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
