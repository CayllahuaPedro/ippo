import { describe, expect, it } from 'vitest';
import { createApiClient } from '../src/core/api';

describe('createApiClient', () => {
  it('builds typed route URLs against the given base', () => {
    const client = createApiClient('http://localhost:3001');
    expect(client.health.$url().href).toBe('http://localhost:3001/api/health');
  });

  it('parses the health response', async () => {
    const response = await createApiClient('http://api.test', {
      fetch: async () => Response.json({ status: 'degraded', database: 'unreachable' }, { status: 503 }),
    }).health.$get();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'degraded', database: 'unreachable' });
  });
});

describe('createApiClient with a session token', () => {
  it('sends the token as a bearer and nothing when there is none', async () => {
    const seen: (string | null)[] = [];
    const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(input instanceof Request ? input.headers : init?.headers);
      seen.push(headers.get('authorization'));
      return Response.json({ status: 'ok', database: 'ok' });
    };
    let token: string | null = 'tok-1';
    const client = createApiClient('http://api.test', { fetch }, async () => token);
    await client.health.$get();
    token = null;
    await client.health.$get();
    expect(seen).toEqual(['Bearer tok-1', null]);
  });
});
