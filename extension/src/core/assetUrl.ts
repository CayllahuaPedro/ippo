/**
 * URL of a file copied into public/ at install or build time (dictionary,
 * kuromoji, fonts). WXT types getURL against the files present when it last
 * ran, and public/dict/ only exists after `build:dict`, so these paths resolve
 * against an entrypoint that always exists instead.
 */
export function assetUrl(path: `/${string}`): string {
  return new URL(path.slice(1), browser.runtime.getURL('/popup.html')).href;
}
