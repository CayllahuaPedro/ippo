import type { AppType } from "@ippo/api";
import { type ClientRequestOptions, hc } from "hono/client";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function createApiClient(baseUrl: string, options?: ClientRequestOptions) {
  return hc<AppType>(baseUrl, options).api;
}
