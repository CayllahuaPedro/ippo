import type { AppType } from '@ippo/api';
import { type ClientRequestOptions, hc } from 'hono/client';

export type TokenSource = () => Promise<string | null>;

export function createApiClient(
  baseUrl: string,
  options?: ClientRequestOptions,
  getToken?: TokenSource,
) {
  if (!getToken) return hc<AppType>(baseUrl, options).api;
  return hc<AppType>(baseUrl, {
    ...options,
    headers: async (): Promise<Record<string, string>> => {
      const token = await getToken();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
  }).api;
}
