import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing';
import {
  clearSessionToken,
  getSessionToken,
  handleExternalMessage,
  saveSessionToken,
} from '../src/core/session';

const WEB = 'http://localhost:3000';

describe('session token storage', () => {
  beforeEach(() => fakeBrowser.reset());

  it('has no token until the web app hands one over', async () => {
    expect(await getSessionToken()).toBeNull();
  });

  it('keeps the token in local storage and forgets it on clear', async () => {
    await saveSessionToken('tok-1');
    expect(await getSessionToken()).toBe('tok-1');
    await clearSessionToken();
    expect(await getSessionToken()).toBeNull();
  });
});

describe('handleExternalMessage', () => {
  beforeEach(() => fakeBrowser.reset());

  it('stores the session token sent by the web app', async () => {
    const result = await handleExternalMessage({ type: 'ippo:session', token: 'tok-1' }, WEB, WEB);
    expect(result).toEqual({ ok: true });
    expect(await getSessionToken()).toBe('tok-1');
  });

  it('forgets the token when the web app signs out', async () => {
    await saveSessionToken('tok-1');
    expect(await handleExternalMessage({ type: 'ippo:signed-out' }, WEB, WEB)).toEqual({ ok: true });
    expect(await getSessionToken()).toBeNull();
  });

  it('ignores messages from any other origin', async () => {
    const result = await handleExternalMessage(
      { type: 'ippo:session', token: 'stolen' },
      'https://evil.com',
      WEB,
    );
    expect(result).toEqual({ ok: false, reason: 'untrusted-origin' });
    expect(await getSessionToken()).toBeNull();
  });

  it('rejects malformed messages', async () => {
    for (const message of [null, 'tok', { type: 'ippo:session' }, { type: 'ippo:session', token: '' }, { type: 'other' }]) {
      expect(await handleExternalMessage(message, WEB, WEB)).toEqual({ ok: false, reason: 'malformed' });
    }
    expect(await getSessionToken()).toBeNull();
  });
});
