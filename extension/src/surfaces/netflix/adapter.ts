/**
 * Everything Ippo assumes about Netflix's player, in one file: its page, its manifests, its
 * internal API and the messages that carry them out of the MAIN world. None of it is
 * documented and it changes often, so when Netflix breaks, this is the file to fix.
 */
import type { Cue } from '../../core/cues';

export const PLAYER_SELECTOR = '.watch-video';
export const VIDEO_SELECTOR = '.watch-video video';
export const NATIVE_CAPTIONS_CSS = '.player-timedtext { display: none !important; }';

/** The only text format whose Japanese is text; the others can be pictures of text. */
const WEBVTT = 'webvtt-lssdh-ios8';
const TEXT_PROFILES: ReadonlySet<unknown> = new Set(['dfxp-ls-sdh', 'simplesdh', 'nflx-cmisc', 'imsc1.1', WEBVTT]);
const SEARCH_BUDGET = 2000;
const POLL_MS = 250;
const TRACK_TIMEOUT_MS = 10_000;

const warn = (message: string, ...details: unknown[]) => console.warn(`[ippo] netflix: ${message}`, ...details);

export interface NetflixTrack {
  id: string;
  languageCode: string;
  closedCaptions: boolean;
  /** Netflix only gives out the address of the tracks it expects to need. */
  url: string | null;
}

export type FromNetflix =
  | { source: 'ippo'; type: 'netflix-tracks'; movieId: string; title: string | null; tracks: NetflixTrack[] }
  | { source: 'ippo'; type: 'netflix-track-missing'; movieId: string; trackId: string };

export type ToNetflix =
  | { source: 'ippo'; type: 'netflix-request-state'; movieId: string }
  | { source: 'ippo'; type: 'netflix-request-track'; movieId: string; trackId: string };

const messageType = (data: unknown): unknown => {
  const message = data as { source?: unknown; type?: unknown } | null;
  return typeof message === 'object' && message?.source === 'ippo' ? message.type : undefined;
};

export const isFromNetflix = (data: unknown): data is FromNetflix =>
  messageType(data) === 'netflix-tracks' || messageType(data) === 'netflix-track-missing';

export const isToNetflix = (data: unknown): data is ToNetflix =>
  messageType(data) === 'netflix-request-state' || messageType(data) === 'netflix-request-track';

/** The title on screen. The player's own id wins: the address can lag behind an autoplayed episode. */
export function currentMovieId(doc: Document, pathname: string): string | null {
  const watching = pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?watch\/(\d+)/i)?.[1];
  if (!watching) return null;
  const playing = doc.querySelector<HTMLElement>(`${PLAYER_SELECTOR} [data-videoid]`)?.dataset.videoid;
  return playing && /^\d+$/.test(playing) ? playing : watching;
}

export const watchUrl = (movieId: string) => `https://www.netflix.com/watch/${movieId}`;

// --- Manifests ---------------------------------------------------------------------------

/** Asks for WebVTT in a manifest request, found by its contents because its keys get renamed. */
export function requestWebVtt(payload: unknown): void {
  const queue: unknown[] = [payload];
  const seen = new Set<unknown>();
  while (queue.length > 0 && seen.size < SEARCH_BUDGET) {
    const value = queue.shift();
    if (typeof value !== 'object' || value === null || seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value) && value.some((item) => TEXT_PROFILES.has(item))) {
      if (!value.includes(WEBVTT)) value.unshift(WEBVTT);
      return;
    }
    queue.push(...Object.values(value));
  }
}

interface RawTrack {
  id?: unknown;
  language?: unknown;
  rawTrackType?: unknown;
  isNoneTrack?: unknown;
  isForcedNarrative?: unknown;
  downloadables?: Record<string, { urls?: { url?: unknown }[] } | undefined>;
}

function toTrack(raw: RawTrack): NetflixTrack | null {
  if (typeof raw?.id !== 'string' || typeof raw.language !== 'string') return null;
  if (raw.isNoneTrack || raw.isForcedNarrative) return null;
  const url = raw.downloadables?.[WEBVTT]?.urls?.[0]?.url;
  return {
    id: raw.id,
    languageCode: raw.language,
    closedCaptions: raw.rawTrackType === 'closedcaptions',
    url: typeof url === 'string' ? url : null,
  };
}

export function manifestTracks(response: unknown): { movieId: string; tracks: NetflixTrack[] } | null {
  const result = (response as { result?: { movieId?: unknown; textTracks?: unknown } } | null)?.result;
  if (!result?.movieId || !Array.isArray(result.textTracks)) return null;
  return {
    movieId: String(result.movieId),
    tracks: result.textTracks.map(toTrack).filter((track): track is NetflixTrack => track !== null),
  };
}

/** Manifests travel encrypted, so the page's own JSON calls are the only place to see them. */
export function hookManifests(json: Pick<JSON, 'parse' | 'stringify'>, onManifest: (response: unknown) => void): void {
  const { parse, stringify } = json;
  json.stringify = function (this: unknown, ...args: unknown[]) {
    try {
      requestWebVtt(args[0]);
    } catch (error) {
      warn('could not ask for WebVTT', error);
    }
    return Reflect.apply(stringify, this, args);
  } as JSON['stringify'];
  json.parse = function (this: unknown, ...args: unknown[]) {
    const value: unknown = Reflect.apply(parse, this, args);
    try {
      onManifest(value);
    } catch (error) {
      warn('could not read a manifest', error);
    }
    return value;
  } as JSON['parse'];
}

// --- Player API --------------------------------------------------------------------------

interface PlayerTrack {
  trackId: string;
}

export interface NetflixPlayer {
  getTextTrackList(): PlayerTrack[];
  getTextTrack(): PlayerTrack | null | undefined;
  setTextTrack(track: PlayerTrack): void;
}

interface VideoMetadata {
  getTitle(): string;
  isEpisodic(): boolean;
  getEpisodeTitle(): string;
}

interface NetflixApi {
  videoPlayer: {
    getAllPlayerSessionIds(): string[];
    getVideoPlayerBySessionId(id: string): NetflixPlayer;
  };
  getVideoMetadataByVideoId(id: string): { getCurrentVideo(): VideoMetadata | undefined } | undefined;
}

function netflixApi(page: unknown): NetflixApi | undefined {
  const { netflix } = page as {
    netflix?: { appContext?: { state?: { playerApp?: { getAPI?(): NetflixApi } } } };
  };
  return netflix?.appContext?.state?.playerApp?.getAPI?.();
}

export function playerOf(page: unknown): NetflixPlayer | null {
  const videoPlayer = netflixApi(page)?.videoPlayer;
  const sessions = videoPlayer?.getAllPlayerSessionIds() ?? [];
  // Previews on the browse page have sessions of their own.
  const session = sessions.find((id) => id.startsWith('watch')) ?? sessions[0];
  return videoPlayer && session ? videoPlayer.getVideoPlayerBySessionId(session) : null;
}

export function titleOf(page: unknown, movieId: string): string | null {
  const video = netflixApi(page)?.getVideoMetadataByVideoId(movieId)?.getCurrentVideo();
  if (!video) return null;
  const episode = video.isEpisodic() ? video.getEpisodeTitle() : '';
  return [video.getTitle(), episode].filter(Boolean).join(' · ') || null;
}

export interface NetflixAgentDeps {
  getPlayer(): NetflixPlayer | null;
  getTitle(movieId: string): string | null;
  post(message: FromNetflix): void;
}

type TrackRequest = { movieId: string; trackId: string };

/** Lives in the page's MAIN world: remembers every title's tracks and gets missing addresses. */
export class NetflixAgent {
  private readonly titles = new Map<string, NetflixTrack[]>();
  private readonly queue: TrackRequest[] = [];
  private working = false;

  constructor(private readonly deps: NetflixAgentDeps) {}

  onManifest(response: unknown): void {
    const manifest = manifestTracks(response);
    if (!manifest) return;
    // Each response carries addresses for different tracks, so keep the ones already known.
    const known = this.titles.get(manifest.movieId) ?? [];
    const urlOf = (id: string) => known.find((track) => track.id === id)?.url ?? null;
    this.titles.set(
      manifest.movieId,
      manifest.tracks.map((track) => ({ ...track, url: track.url ?? urlOf(track.id) })),
    );
    this.publish(manifest.movieId);
  }

  onMessage(message: ToNetflix): void {
    if (message.type === 'netflix-request-state') return this.publish(message.movieId);
    this.queue.push({ movieId: message.movieId, trackId: message.trackId });
    void this.work();
  }

  private publish(movieId: string): void {
    const tracks = this.titles.get(movieId);
    if (!tracks) return;
    this.deps.post({ source: 'ippo', type: 'netflix-tracks', movieId, title: this.title(movieId), tracks });
  }

  private title(movieId: string): string | null {
    try {
      return this.deps.getTitle(movieId);
    } catch (error) {
      warn('could not read the title', error);
      return null;
    }
  }

  private hasUrl({ movieId, trackId }: TrackRequest): boolean {
    return this.titles.get(movieId)?.some((track) => track.id === trackId && track.url) ?? false;
  }

  private async work(): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      for (let next = this.queue.shift(); next; next = this.queue.shift()) {
        await this.fetchUrl(next);
        if (!this.hasUrl(next)) this.deps.post({ source: 'ippo', type: 'netflix-track-missing', ...next });
      }
    } finally {
      this.working = false;
    }
  }

  /** Netflix hands out a track's address once its own player shows it, so show it for a moment. */
  private async fetchUrl(request: TrackRequest): Promise<void> {
    if (this.hasUrl(request)) return;
    const deadline = Date.now() + TRACK_TIMEOUT_MS;
    /** Polls until there is an answer, or gives up at the deadline. */
    const until = async <T>(check: () => T): Promise<T> => {
      let answer = check();
      while (!answer && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        answer = check();
      }
      return answer;
    };
    try {
      // The manifest arrives before the player that will use it.
      const found = await until(() => {
        const player = this.deps.getPlayer();
        const track = player?.getTextTrackList().find(({ trackId }) => trackId === request.trackId);
        return player && track ? { player, track } : null;
      });
      if (!found) return warn('the player has no such subtitle track', request.trackId);
      const { player, track } = found;
      const chosen = player.getTextTrack();
      player.setTextTrack(track);
      try {
        await until(() => this.hasUrl(request) && player.getTextTrack()?.trackId === request.trackId);
      } finally {
        if (chosen) player.setTextTrack(chosen);
      }
      if (!this.hasUrl(request)) warn('no address arrived for the subtitle track', request.trackId);
    } catch (error) {
      warn('could not load the subtitle track', error);
    }
  }
}

// --- Subtitle files ----------------------------------------------------------------------

const TIMING = /^((?:\d+:)?\d{2}:\d{2}\.\d{3})\s+-->\s+((?:\d+:)?\d{2}:\d{2}\.\d{3})/;
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', nbsp: ' ', lrm: '', rlm: '' };

const seconds = (stamp: string) => stamp.split(':').reduce((total, part) => total * 60 + Number(part), 0);

const plainText = (lines: string[]) =>
  lines
    .join('\n')
    .replace(/<rt>.*?<\/rt>/gs, '')
    .replace(/<[^>]*>/g, '')
    .replace(/&(\w+);/g, (entity, name: string) => ENTITIES[name] ?? entity)
    .trim();

/** Netflix writes two speakers at once as two cues with the same timing; they become one. */
export function parseWebVtt(raw: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of raw.replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n');
    const at = lines.findIndex((line) => TIMING.test(line));
    if (at < 0) continue;
    const [, start, end] = lines[at].match(TIMING)!;
    const cue = { start: seconds(start), end: seconds(end), text: plainText(lines.slice(at + 1)) };
    if (!/[\p{L}\p{N}]/u.test(cue.text) || cue.end <= cue.start) continue;
    const previous = cues.at(-1);
    if (previous && previous.start === cue.start && previous.end === cue.end) previous.text += `\n${cue.text}`;
    else cues.push(cue);
  }
  return cues.sort((a, b) => a.start - b.start);
}
