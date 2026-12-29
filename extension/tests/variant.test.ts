import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEVELOPMENT, PRODUCTION, variantFor } from '../src/core/variant';

/** How Chrome derives an id from a manifest key: SHA-256, first 32 hex digits, 0-f as a-p. */
const idOf = (publicKey: string) =>
  createHash('sha256')
    .update(Buffer.from(publicKey, 'base64'))
    .digest('hex')
    .slice(0, 32)
    .replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));

describe('extension variants', () => {
  it.each([PRODUCTION, DEVELOPMENT])('$name has the id its key gives it', ({ publicKey, id }) => {
    expect(idOf(publicKey)).toBe(id);
  });

  it('keeps the production id and gives dev another, so both load in one profile', () => {
    expect(PRODUCTION.id).toBe('ibeglecogkkpkmmgjmaoomcmajkoedgd');
    expect(DEVELOPMENT.id).not.toBe(PRODUCTION.id);
  });

  it('points production at the live site and everything else at localhost', () => {
    expect(variantFor('production')).toMatchObject({
      webOrigin: 'https://ippo-blond.vercel.app',
      apiUrl: 'https://ippo-blond.vercel.app',
    });
    expect(variantFor('development')).toMatchObject({
      name: 'Ippo for Chrome (dev)',
      webOrigin: 'http://localhost:3000',
      apiUrl: 'http://localhost:3001',
    });
  });

  it('lets the environment override the origins, but not with an empty value', () => {
    const env = { WXT_WEB_ORIGIN: 'https://preview.test', WXT_API_URL: '' };
    expect(variantFor('production', env)).toMatchObject({
      id: PRODUCTION.id,
      webOrigin: 'https://preview.test',
      apiUrl: PRODUCTION.apiUrl,
    });
  });
});
