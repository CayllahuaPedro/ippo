import type { NetflixTrack } from './adapter';

const primaryTag = (code: string) => code.toLowerCase().split('-')[0];

/** The exact language before a sibling of it (zh-Hans before zh-Hant), dialogue before captions. */
function pick(tracks: readonly NetflixTrack[], language: string): NetflixTrack | null {
  const exact = (track: NetflixTrack) => track.languageCode.toLowerCase() === language.toLowerCase();
  const [best] = tracks
    .filter((track) => primaryTag(track.languageCode) === primaryTag(language))
    .toSorted((a, b) => Number(exact(b)) - Number(exact(a)) || Number(a.closedCaptions) - Number(b.closedCaptions));
  return best ?? null;
}

export function selectNetflixTracks(tracks: readonly NetflixTrack[], nativeLang: string) {
  const ja = pick(tracks, 'ja');
  if (!ja || primaryTag(nativeLang) === 'ja') return null;
  return { ja, translation: pick(tracks, nativeLang) };
}
