import { API_URL, createApiClient } from "@/lib/api";
import type { DeckClient } from "../types";
import { localTimeZone } from "./time-zone";

export function createDeckClient(
  baseUrl = API_URL,
  fetch?: typeof globalThis.fetch,
  timeZone: () => string = localTimeZone,
): DeckClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return {
    async decks() {
      const response = await api.decks.$get({ query: { tz: timeZone() } });
      if ((response.status as number) === 401) return "signed-out";
      if (!response.ok) throw new Error(`decks request failed with ${response.status}`);
      return response.json();
    },
    async options(deckId) {
      const response = await api.decks[":id"].options.$get({ param: { id: deckId } });
      const status = response.status as number;
      if (status === 401) return "signed-out";
      if (status === 404) return "missing";
      if (!response.ok) throw new Error(`deck options request failed with ${status}`);
      return (await response.json()).options;
    },
    async saveOptions(deckId, options) {
      const response = await api.decks[":id"].options.$put({ param: { id: deckId }, json: options });
      if (!response.ok) throw new Error(`saving deck options failed with ${response.status}`);
      return (await response.json()).options;
    },
  };
}
