import type { Cue } from '../../core/cues';
import type { Settings } from '../../core/settings';
import type { SubtitleOverlay } from '../../ui/SubtitleOverlay';
import { type FromNetflix, type NetflixTrack, parseWebVtt, type ToNetflix } from './adapter';
import { selectNetflixTracks } from './tracks';

export interface Mounted {
  overlay: SubtitleOverlay;
  /** False once the player threw away the element this was mounted on. */
  alive(): boolean;
}

export interface NetflixSessionDeps {
  fetchText(url: string): Promise<string>;
  send(message: ToNetflix): void;
  mount(): Mounted | null;
  attach(overlay: SubtitleOverlay, primary: Cue[], secondary: Cue[]): () => void;
  setNativeHidden(hidden: boolean): void;
}

const warn = (message: string, ...details: unknown[]) => console.warn(`[ippo] netflix: ${message}`, ...details);

type Line = { track: NetflixTrack; cues: Cue[] | null; asked: boolean; fetching: boolean };

/**
 * Follows the title on screen. `tick` is called on a timer because Netflix announces nothing:
 * titles change, and the player is rebuilt, without an event to listen to.
 */
export class NetflixSession {
  private movieId: string | null = null;
  private tracks: NetflixTrack[] = [];
  private knownTitle: string | null = null;
  private ja: Line | null = null;
  private translation: Line | null = null;
  private mounted: Mounted | null = null;
  private detach: (() => void) | null = null;

  constructor(
    private readonly deps: NetflixSessionDeps,
    private settings: Settings,
  ) {}

  /** Where a mined word comes from. */
  get playing(): { movieId: string; title: string | null } | null {
    return this.movieId ? { movieId: this.movieId, title: this.knownTitle } : null;
  }

  tick(movieId: string | null): void {
    if (movieId !== this.movieId) {
      this.reset();
      this.movieId = movieId;
      this.requestState();
    }
    if (this.mounted && !this.mounted.alive()) this.unmount();
    this.show();
  }

  onMessage(message: FromNetflix): void {
    if (message.movieId !== this.movieId || !this.settings.netflixDualSubs) return;
    if (message.type === 'netflix-track-missing') return this.giveUpOn(message.trackId);
    this.tracks = message.tracks;
    this.knownTitle = message.title ?? this.knownTitle;
    this.select();
  }

  onSettings(settings: Settings): void {
    const previous = this.settings;
    this.settings = settings;
    if (settings.netflixDualSubs !== previous.netflixDualSubs) {
      this.reset();
      this.requestState();
    } else if (settings.nativeLang !== previous.nativeLang) this.select();
  }

  teardown(): void {
    this.reset();
    this.movieId = null;
  }

  private requestState(): void {
    if (!this.settings.netflixDualSubs || !this.movieId) return;
    this.deps.send({ source: 'ippo', type: 'netflix-request-state', movieId: this.movieId });
  }

  private select(): void {
    const selection = selectNetflixTracks(this.tracks, this.settings.nativeLang);
    if (!selection) return this.clearLines();
    const translationBefore = this.translation?.track.id;
    this.ja = this.lineFor(this.ja, selection.ja);
    this.translation = selection.translation && this.lineFor(this.translation, selection.translation);
    if (this.translation?.track.id !== translationBefore) this.refresh();
    void this.load(this.ja);
    if (this.translation) void this.load(this.translation);
  }

  private giveUpOn(trackId: string): void {
    for (const line of [this.ja, this.translation]) {
      if (line?.track.id === trackId && !line.cues) line.cues = [];
    }
    this.refresh();
  }

  private lineFor(line: Line | null, track: NetflixTrack): Line {
    if (line?.track.id !== track.id) return { track, cues: null, asked: false, fetching: false };
    line.track = track;
    return line;
  }

  private async load(line: Line): Promise<void> {
    if (line.cues || line.fetching) return;
    if (!line.track.url) {
      if (line.asked || !this.movieId) return;
      line.asked = true;
      // The player is about to show this track itself for a moment.
      this.deps.setNativeHidden(true);
      this.deps.send({
        source: 'ippo',
        type: 'netflix-request-track',
        movieId: this.movieId,
        trackId: line.track.id,
      });
      return;
    }
    line.fetching = true;
    try {
      if (new URL(line.track.url).protocol !== 'https:') throw new Error('not an https address');
      line.cues = parseWebVtt(await this.deps.fetchText(line.track.url));
    } catch (error) {
      // An empty line rather than a retry: the next title asks again.
      warn('subtitle fetch failed', error);
      line.cues = [];
    }
    line.fetching = false;
    if (line !== this.ja && line !== this.translation) return;
    this.refresh();
  }

  /** Puts the current lines on the overlay, keeping the overlay itself. */
  private refresh(): void {
    this.runDetach();
    this.show();
  }

  private show(): void {
    if (this.detach || !this.ja?.cues) return;
    if (this.ja.cues.length === 0) return this.deps.setNativeHidden(false);
    const fresh = !this.mounted;
    try {
      this.mounted ??= this.deps.mount();
      if (!this.mounted) return;
      this.detach = this.deps.attach(this.mounted.overlay, this.ja.cues, this.translation?.cues ?? []);
      this.deps.setNativeHidden(true);
    } catch (error) {
      warn('could not show the subtitles', error);
      return this.clearLines();
    }
    // The title is often unknown while the manifest loads, but not once the video is up.
    if (fresh && !this.knownTitle) this.requestState();
  }

  private runDetach(): void {
    this.detach?.();
    this.detach = null;
  }

  private unmount(): void {
    this.runDetach();
    this.mounted?.overlay.destroy();
    this.mounted = null;
  }

  private clearLines(): void {
    this.unmount();
    this.ja = null;
    this.translation = null;
    this.deps.setNativeHidden(false);
  }

  private reset(): void {
    this.clearLines();
    this.tracks = [];
    this.knownTitle = null;
  }
}
