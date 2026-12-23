import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  currentMovieId,
  hookManifests,
  isFromNetflix,
  isToNetflix,
  manifestTracks,
  NetflixAgent,
  type NetflixPlayer,
  parseWebVtt,
  playerOf,
  requestWebVtt,
  titleOf,
} from '../src/surfaces/netflix/adapter';

const WEBVTT = 'webvtt-lssdh-ios8';

const raw = (id: string, language: string, url?: string, extra: object = {}) => ({
  id,
  language,
  rawTrackType: 'subtitles',
  isNoneTrack: false,
  isForcedNarrative: false,
  downloadables: url ? { [WEBVTT]: { urls: [{ url }] } } : {},
  ...extra,
});
const manifest = (movieId: number, ...textTracks: object[]) => ({ result: { movieId, textTracks } });

describe('currentMovieId', () => {
  const page = (html = '') => new DOMParser().parseFromString(html, 'text/html');

  it('reads the id from the address, with or without a locale', () => {
    expect(currentMovieId(page(), '/watch/80113037')).toBe('80113037');
    expect(currentMovieId(page(), '/ar-en/watch/80113037')).toBe('80113037');
    expect(currentMovieId(page(), '/browse')).toBeNull();
  });

  it("prefers the player's own id, which moves first when an episode autoplays", () => {
    const doc = page('<div class="watch-video"><div data-videoid="2"></div></div>');
    expect(currentMovieId(doc, '/watch/1')).toBe('2');
  });
});

describe('requestWebVtt', () => {
  it('asks for WebVTT once, next to the text formats the player already wants', () => {
    const payload = { params: { renamed: ['playready-h264mpl30-dash', 'simplesdh'] } };
    requestWebVtt(payload);
    requestWebVtt(payload);
    expect(payload.params.renamed).toEqual([WEBVTT, 'playready-h264mpl30-dash', 'simplesdh']);
  });

  it('leaves everything else alone, cycles included', () => {
    const cyclic: Record<string, unknown> = { list: ['a', 'b'], none: null };
    cyclic.self = cyclic;
    requestWebVtt(cyclic);
    expect(cyclic.list).toEqual(['a', 'b']);
  });
});

describe('manifestTracks', () => {
  it('keeps real subtitles, and the ones still without an address', () => {
    const tracks = [
      raw('1', 'ja', 'https://cdn.test/ja'),
      raw('2', 'es'),
      raw('3', 'en', undefined, { rawTrackType: 'closedcaptions' }),
      raw('4', 'none', undefined, { isNoneTrack: true }),
      raw('5', 'en', 'https://cdn.test/forced', { isForcedNarrative: true }),
      null,
    ];
    expect(manifestTracks(manifest(7, ...(tracks as object[])))).toEqual({
      movieId: '7',
      tracks: [
        { id: '1', languageCode: 'ja', closedCaptions: false, url: 'https://cdn.test/ja' },
        { id: '2', languageCode: 'es', closedCaptions: false, url: null },
        { id: '3', languageCode: 'en', closedCaptions: true, url: null },
      ],
    });
  });

  it.each([null, 3, 'x', [], {}, { result: {} }, { result: { movieId: 1 } }])('ignores %j', (value) => {
    expect(manifestTracks(value)).toBeNull();
  });
});

describe('hookManifests', () => {
  const fakeJson = () => ({ parse: JSON.parse, stringify: JSON.stringify });

  it('sees every parsed value and changes no result', () => {
    const json = fakeJson();
    const seen = vi.fn();
    hookManifests(json, seen);
    expect(json.parse('{"a":1}', (key, value) => (key === 'a' ? value + 1 : value))).toEqual({ a: 2 });
    expect(seen).toHaveBeenCalledWith({ a: 2 });
    expect(json.stringify({ profiles: ['simplesdh'] })).toBe(`{"profiles":["${WEBVTT}","simplesdh"]}`);
    expect(json.stringify({ a: 1 }, null, 1)).toBe(JSON.stringify({ a: 1 }, null, 1));
  });

  it("never breaks the page's own JSON", () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const json = fakeJson();
    hookManifests(json, () => {
      throw new Error('ours');
    });
    expect(json.parse('[1]')).toEqual([1]);
    expect(() => json.parse('{')).toThrow(SyntaxError);
  });
});

describe('the player API', () => {
  const page = (sessions: string[], video?: object) => ({
    netflix: {
      appContext: {
        state: {
          playerApp: {
            getAPI: () => ({
              videoPlayer: { getAllPlayerSessionIds: () => sessions, getVideoPlayerBySessionId: (id: string) => id },
              getVideoMetadataByVideoId: () => ({ getCurrentVideo: () => video }),
            }),
          },
        },
      },
    },
  });

  it('takes the watch session over a preview, and copes with a page without one', () => {
    expect(playerOf(page(['motion-1', 'watch-2']))).toBe('watch-2');
    expect(playerOf(page([]))).toBeNull();
    expect(playerOf({})).toBeNull();
  });

  it('names the show and the episode', () => {
    const video = { getTitle: () => '深夜食堂', isEpisodic: () => true, getEpisodeTitle: () => '豚汁定食' };
    expect(titleOf(page([], video), '1')).toBe('深夜食堂 · 豚汁定食');
    expect(titleOf(page([], { ...video, isEpisodic: () => false }), '1')).toBe('深夜食堂');
    expect(titleOf(page([]), '1')).toBeNull();
  });
});

describe('NetflixAgent', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup(player: NetflixPlayer | null = null) {
    const post = vi.fn();
    const current = { player };
    const agent = new NetflixAgent({ getPlayer: () => current.player, getTitle: () => 'Show', post });
    return { agent, post, current };
  }
  /** A player that, like Netflix's, downloads a manifest when a track is chosen. */
  function fakePlayer(onChoose: (trackId: string) => void = () => {}) {
    const tracks = [{ trackId: 'off' }, { trackId: 'ja' }];
    let current = tracks[0];
    const history: string[] = [];
    const player: NetflixPlayer = {
      getTextTrackList: () => tracks,
      getTextTrack: () => current,
      setTextTrack: (track) => {
        current = track;
        history.push(track.trackId);
        onChoose(track.trackId);
      },
    };
    return { player, history };
  }
  const ask = { source: 'ippo', type: 'netflix-request-track', movieId: '7', trackId: 'ja' } as const;

  it('keeps an address once seen, though later manifests leave it out', () => {
    const { agent, post } = setup();
    agent.onManifest(manifest(7, raw('ja', 'ja', 'https://cdn.test/ja'), raw('en', 'en')));
    agent.onManifest(manifest(7, raw('ja', 'ja'), raw('en', 'en', 'https://cdn.test/en')));
    expect(post.mock.lastCall![0]).toMatchObject({
      type: 'netflix-tracks',
      movieId: '7',
      title: 'Show',
      tracks: [{ url: 'https://cdn.test/ja' }, { url: 'https://cdn.test/en' }],
    });
  });

  it('answers a request for the state only when it knows the title', () => {
    const { agent, post } = setup();
    agent.onMessage({ source: 'ippo', type: 'netflix-request-state', movieId: '7' });
    expect(post).not.toHaveBeenCalled();
    agent.onManifest(manifest(7));
    agent.onMessage({ source: 'ippo', type: 'netflix-request-state', movieId: '7' });
    expect(post).toHaveBeenCalledTimes(2);
  });

  it("borrows the player to get an address, then puts the viewer's track back", async () => {
    const { player, history } = fakePlayer((id) => {
      if (id === 'ja') setTimeout(() => agent.onManifest(manifest(7, raw('ja', 'ja', 'https://cdn.test/ja'))), 600);
    });
    const { agent, post } = setup(player);
    agent.onManifest(manifest(7, raw('ja', 'ja')));
    agent.onMessage(ask);
    await vi.advanceTimersByTimeAsync(1000);
    expect(history).toEqual(['ja', 'off']);
    expect(post.mock.lastCall![0].tracks[0].url).toBe('https://cdn.test/ja');
  });

  it('waits for a player that starts after its manifest', async () => {
    const { player, history } = fakePlayer(() => agent.onManifest(manifest(7, raw('ja', 'ja', 'https://cdn.test/ja'))));
    const { agent, current } = setup();
    agent.onManifest(manifest(7, raw('ja', 'ja')));
    agent.onMessage(ask);
    await vi.advanceTimersByTimeAsync(2000);
    current.player = player;
    await vi.advanceTimersByTimeAsync(1000);
    expect(history).toEqual(['ja', 'off']);
  });

  it('says so when no address ever arrives, with the track put back', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { player, history } = fakePlayer();
    const { agent, post } = setup(player);
    agent.onManifest(manifest(7, raw('ja', 'ja')));
    agent.onMessage(ask);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(history).toEqual(['ja', 'off']);
    expect(post).toHaveBeenLastCalledWith({ source: 'ippo', type: 'netflix-track-missing', movieId: '7', trackId: 'ja' });
  });
});

describe('messages', () => {
  it('tells its own from the page', () => {
    expect(isFromNetflix({ source: 'ippo', type: 'netflix-tracks' })).toBe(true);
    expect(isToNetflix({ source: 'ippo', type: 'netflix-request-state' })).toBe(true);
    for (const other of [null, 'x', { type: 'netflix-tracks' }, { source: 'ippo', type: 'tracks' }]) {
      expect(isFromNetflix(other) || isToNetflix(other)).toBe(false);
    }
  });
});

describe('parseWebVtt', () => {
  const file = (...blocks: string[]) => ['WEBVTT', 'NOTE Netflix', ...blocks].join('\n\n');

  it('reads timings and strips the markup', () => {
    const vtt = file('1\n00:01:02.500 --> 00:01:04.000 position:50.00%,middle line:84.67%\n<c.japanese><c.bg_transparent>猫が&lrm;いる &amp; 寝る</c></c>');
    expect(parseWebVtt(vtt)).toEqual([{ start: 62.5, end: 64, text: '猫がいる & 寝る' }]);
  });

  it('drops furigana, which the overlay would show as part of the word', () => {
    const vtt = file('00:01.000 --> 00:02.000\n<ruby>猫<rt>ねこ</rt></ruby>だ');
    expect(parseWebVtt(vtt)[0].text).toBe('猫だ');
  });

  it('joins cues shown at the same time and skips ones without words', () => {
    const vtt = file(
      '00:00:01.000 --> 00:00:02.000\n（田中）はい',
      '00:00:01.000 --> 00:00:02.000\n（鈴木）いいえ',
      '00:00:03.000 --> 00:00:04.000\n♪～',
    );
    expect(parseWebVtt(vtt)).toEqual([{ start: 1, end: 2, text: '（田中）はい\n（鈴木）いいえ' }]);
  });

  it('handles Windows line ends, long films and rubbish', () => {
    expect(parseWebVtt('WEBVTT\r\n\r\n01:00:00.000 --> 01:00:01.000\r\nはい\r\n')).toEqual([
      { start: 3600, end: 3601, text: 'はい' },
    ]);
    expect(parseWebVtt('<html>nope</html>')).toEqual([]);
  });
});
