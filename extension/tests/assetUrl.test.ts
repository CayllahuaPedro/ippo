import { describe, expect, it } from 'vitest';
import { assetUrl } from '../src/core/assetUrl';

describe('assetUrl', () => {
  const root = browser.runtime.getURL('/popup.html').replace(/popup\.html$/, '');

  it('resolves a generated file against the extension root', () => {
    expect(assetUrl('/dict/pitch.json')).toBe(`${root}dict/pitch.json`);
  });

  it('keeps the trailing slash of a folder', () => {
    expect(assetUrl('/kuromoji/')).toBe(`${root}kuromoji/`);
  });
});
