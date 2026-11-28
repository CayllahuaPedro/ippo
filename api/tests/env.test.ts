import { describe, expect, it } from 'bun:test';
import { parseEnv } from '../src/env';

describe('parseEnv', () => {
  it('reads the database url and defaults the port', () => {
    expect(parseEnv({ DATABASE_URL: 'postgres://ippo:ippo@localhost:5432/ippo' })).toEqual({
      DATABASE_URL: 'postgres://ippo:ippo@localhost:5432/ippo',
      PORT: 3001,
    });
  });

  it('turns PORT into a number', () => {
    expect(parseEnv({ DATABASE_URL: 'postgres://x@localhost/x', PORT: '8080' }).PORT).toBe(8080);
  });

  it('refuses to start without a database url, naming the variable', () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });
});