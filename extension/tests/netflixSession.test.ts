import { describe, expect, it, vi } from 'vitest';
import type { Settings } from '../src/core/settings';
import type { NetflixTrack } from '../src/surfaces/netflix/adapter';
import { NetflixSession } from '../src/surfaces/netflix/session';
import { selectNetflixTracks } from '../src/surfaces/netflix/tracks';
import type { SubtitleOverlay } from '../src/ui/SubtitleOverlay';

const ON: Settings = { youtubeDualSubs: true, netflixDualSubs: true, nativeLang: 'en', pauseOnLookup: true };

const track = (id: string, languageCode: string, url: string | null = `https://cdn.test/${id}`, closedCaptions = false): NetflixTrack => ({
  id,
  languageCode,
  closedCaptions,
  url,
});
const JA = track('ja', 'ja');
const EN = track('en', 'en');
const ES = track('es', 'es-ES');
const tracks = (list: NetflixTrack[], movieId = '7', title: string | null = 'Show') =>
  ({ source: 'ippo', type: 'netflix-tracks', movieId, title, tracks: list }) as const;

function setup(settings = ON) {
  const state = { alive: true, player: true, native: 'shown', shown: null as [string, string] | null };
  const deps = {
    fetchText: vi.fn(async (url: string) => `WEBVTT\n\n00:01.000 --> 00:02.000\n${url.split('/').at(-1)}`),
    send: vi.fn(),
    mount: vi.fn(() =>
      state.player
        ? { overlay: { destroy: vi.fn() } as unknown as SubtitleOverlay, alive: () => state.alive }
        : null,
    ),
    attach: vi.fn((_overlay: SubtitleOverlay, primary: { text: string }[], secondary: { text: string }[]) => {
      state.shown = [primary[0]?.text ?? '', secondary[0]?.text ?? ''];
      return () => {
        state.shown = null;
      };
    }),
    setNativeHidden: vi.fn((hidden: boolean) => {
      state.native = hidden ? 'hidden' : 'shown';
    }),
  };
  return { session: new NetflixSession(deps, settings), deps, state };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('selectNetflixTracks', () => {
  it('prefers dialogue to captions, and takes captions when that is all there is', () => {
    const cc = track('ja-cc', 'ja', null, true);
    expect(selectNetflixTracks([cc, JA, EN], 'en')).toEqual({ ja: JA, translation: EN });
    expect(selectNetflixTracks([cc], 'en')).toEqual({ ja: cc, translation: null });
  });

  it('takes the exact language before a sibling of it', () => {
    const [hant, hans] = [track('hant', 'zh-Hant'), track('hans', 'zh-Hans')];
    expect(selectNetflixTracks([JA, hant, hans], 'zh-Hans')?.translation).toBe(hans);
    expect(selectNetflixTracks([JA, hant], 'zh-Hans')?.translation).toBe(hant);
  });

  it('has nothing to do without Japanese, or for a Japanese speaker', () => {
    expect(selectNetflixTracks([EN], 'en')).toBeNull();
    expect(selectNetflixTracks([JA], 'ja')).toBeNull();
  });
});

describe('NetflixSession', () => {
  it('shows both lines and hides the native ones', async () => {
    const { session, deps, state } = setup();
    session.tick('7');
    expect(deps.send).toHaveBeenCalledWith({ source: 'ippo', type: 'netflix-request-state', movieId: '7' });
    session.onMessage(tracks([JA, EN]));
    await settle();
    expect(state).toMatchObject({ shown: ['ja', 'en'], native: 'hidden' });
    expect(session.playing).toEqual({ movieId: '7', title: 'Show' });
  });

  it('waits for the player, and moves to the new one when it is rebuilt', async () => {
    const { session, deps, state } = setup();
    state.player = false;
    session.tick('7');
    session.onMessage(tracks([JA, EN]));
    await settle();
    expect(state.shown).toBeNull();

    state.player = true;
    session.tick('7');
    expect(state.shown).toEqual(['ja', 'en']);

    state.alive = false;
    const before = deps.mount.mock.calls.length;
    session.tick('7');
    expect(deps.mount).toHaveBeenCalledTimes(before + 1);
    expect(state.shown).toEqual(['ja', 'en']);
  });

  it('asks once for an address it lacks, and shows Japanese meanwhile', async () => {
    const { session, deps, state } = setup();
    session.tick('7');
    const pending = tracks([JA, { ...EN, url: null }]);
    session.onMessage(pending);
    session.onMessage(pending);
    await settle();
    expect(state.shown).toEqual(['ja', '']);
    expect(deps.send.mock.calls.filter(([m]) => m.type === 'netflix-request-track')).toHaveLength(1);

    session.onMessage(tracks([JA, EN]));
    await settle();
    expect(state.shown).toEqual(['ja', 'en']);
    expect(deps.fetchText).toHaveBeenCalledTimes(2);
  });

  it("gives the viewer Netflix's own subtitles back when Japanese can't be had", async () => {
    const { session, state } = setup();
    session.tick('7');
    session.onMessage(tracks([{ ...JA, url: null }]));
    expect(state.native).toBe('hidden');
    session.onMessage({ source: 'ippo', type: 'netflix-track-missing', movieId: '7', trackId: 'ja' });
    expect(state).toMatchObject({ native: 'shown', shown: null });
  });

  it('does the same when the file fails to load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { session, deps, state } = setup();
    deps.fetchText.mockRejectedValue(new Error('403'));
    session.tick('7');
    session.onMessage(tracks([JA]));
    await settle();
    expect(state).toMatchObject({ native: 'shown', shown: null });
  });

  it('drops everything on the next episode, late answers included', async () => {
    const { session, deps, state } = setup();
    let answer!: (vtt: string) => void;
    deps.fetchText.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    session.tick('7');
    session.onMessage(tracks([JA]));
    session.tick('8');
    answer('WEBVTT\n\n00:01.000 --> 00:02.000\nold');
    session.onMessage(tracks([JA], '7'));
    await settle();
    expect(state).toMatchObject({ shown: null, native: 'shown' });
    expect(session.playing).toEqual({ movieId: '8', title: null });
  });

  it('turns off and on again from the settings, and changes the translation', async () => {
    const { session, state } = setup();
    session.tick('7');
    session.onMessage(tracks([JA, EN, ES]));
    await settle();

    session.onSettings({ ...ON, nativeLang: 'es' });
    await settle();
    expect(state.shown).toEqual(['ja', 'es']);

    session.onSettings({ ...ON, netflixDualSubs: false });
    session.onMessage(tracks([JA, EN]));
    await settle();
    expect(state).toMatchObject({ shown: null, native: 'shown' });

    session.onSettings(ON);
    session.onMessage(tracks([JA, EN]));
    await settle();
    expect(state.shown).toEqual(['ja', 'en']);
  });

  it('never fetches an address that is not https', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { session, deps } = setup();
    session.tick('7');
    session.onMessage(tracks([{ ...JA, url: 'http://cdn.test/ja' }]));
    await settle();
    expect(deps.fetchText).not.toHaveBeenCalled();
  });
});
