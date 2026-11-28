import { describe, expect, it } from 'vitest';
import { createApiClient } from '../src/core/api';

describe('createApiClient', () => {
  it('builds typed route URLs against the given base', () => {
    const client = createApiClient('http://localhost:3001');
    expect(client.health.$url().href).toBe('http://localhost:3001/health');
  });

  it('parses the health response', async () => {
    const response = await createApiClient('http://api.test', {
      fetch: async () => Response.json({ status: 'degraded', database: 'unreachable' }, { status: 503 }),
    }).health.$get();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'degraded', database: 'unreachable' });
  });
});
