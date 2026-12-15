import { API_URL, createApiClient } from "@/lib/api";
import type { DeckClient } from "../types";

export function createDeckClient(baseUrl = API_URL, fetch?: typeof globalThis.fetch): DeckClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return {
    async decks() {
      const response = await api.decks.$get();
      if ((response.status as number) === 401) return "signed-out";
      if (!response.ok) throw new Error(`decks request failed with ${response.status}`);
      return response.json();
    },
  };
}
