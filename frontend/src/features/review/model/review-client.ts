import { API_URL, createApiClient } from "@/lib/api";
import type { ReviewClient } from "../types";

export function createReviewClient(baseUrl = API_URL, fetch?: typeof globalThis.fetch): ReviewClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return {
    async due(deck) {
      const response = await api.cards.due.$get({ query: deck ? { deck } : {} });
      if ((response.status as number) === 401) return "signed-out";
      if (response.status === 404) return "missing";
      if (!response.ok) throw new Error(`due cards request failed with ${response.status}`);
      return response.json();
    },
    async review(cardId, rating) {
      const response = await api.reviews.$post({ json: { cardId, rating } });
      if (!response.ok) throw new Error(`review request failed with ${response.status}`);
    },
  };
}
