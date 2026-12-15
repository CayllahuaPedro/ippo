import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import { loadAccount } from '../src/core/account';
import { getSessionToken, saveSessionToken } from '../src/core/session';

const me = { id: 'u1', name: 'Ana', email: 'ana@example.com', image: null };

describe('loadAccount', () => {
  beforeEach(() => fakeBrowser.reset());

  it('is signed out without asking the server when there is no token', async () => {
    const fetch = vi.fn();
    expect(await loadAccount('http://api.test', fetch)).toEqual({ state: 'signed-out' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks /me with the stored token as a bearer', async () => {
    await saveSessionToken('tok-1');
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input instanceof Request ? input.url : input)).toBe('http://api.test/api/me');
      const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
      expect(headers.get('authorization')).toBe('Bearer tok-1');
      return Response.json(me);
    });
    expect(await loadAccount('http://api.test', fetch)).toEqual({
      state: 'signed-in',
      name: 'Ana',
      email: 'ana@example.com',
    });
  });

  it('forgets a token the server no longer accepts', async () => {
    await saveSessionToken('revoked');
    const fetch = vi.fn(async () => Response.json({ error: 'unauthorized' }, { status: 401 }));
    expect(await loadAccount('http://api.test', fetch)).toEqual({ state: 'signed-out' });
    expect(await getSessionToken()).toBeNull();
  });

  it('keeps the token and reports offline when the server cannot be reached', async () => {
    await saveSessionToken('tok-1');
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    expect(await loadAccount('http://api.test', fetch)).toEqual({ state: 'offline' });
    expect(await getSessionToken()).toBe('tok-1');
  });
});
