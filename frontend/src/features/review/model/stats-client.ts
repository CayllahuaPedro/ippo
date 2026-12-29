import { API_URL, createApiClient } from "@/lib/api";
import type { StatsClient } from "../types";
import { localTimeZone } from "./time-zone";

export function createStatsClient(
  baseUrl = API_URL,
  fetch?: typeof globalThis.fetch,
  timeZone: () => string = localTimeZone,
): StatsClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });
  return {
    async stats(deck) {
      const response = await api.stats.$get({ query: { tz: timeZone(), ...(deck && { deck }) } });
      if ((response.status as number) === 401) return "signed-out";
      if (!response.ok) throw new Error(`stats request failed with ${response.status}`);
      return response.json();
    },
  };
}
