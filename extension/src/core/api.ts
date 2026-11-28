import type { AppType } from '@ippo/api';
import { type ClientRequestOptions, hc } from 'hono/client';

export function createApiClient(baseUrl: string, options?: ClientRequestOptions) {
  return hc<AppType>(baseUrl, options);
}
