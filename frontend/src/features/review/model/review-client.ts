import { API_URL, createApiClient } from "@/lib/api";
import type { ReviewClient } from "../types";
import { localTimeZone } from "./time-zone";

export function createReviewClient(
  baseUrl = API_URL,
  fetch?: typeof globalThis.fetch,
  timeZone: () => string = localTimeZone,
): ReviewClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return {
    async due(deck) {
      const response = await api.cards.due.$get({ query: { tz: timeZone(), ...(deck && { deck }) } });
      if ((response.status as number) === 401) return "signed-out";
      if (response.status === 404) return "missing";
      if (!response.ok) throw new Error(`due cards request failed with ${response.status}`);
      return response.json();
    },
    async review(cardId, rating) {
      const response = await api.reviews.$post({ json: { cardId, rating } });
      if (!response.ok) throw new Error(`review request failed with ${response.status}`);
      const { reviewId } = await response.json();
      return { reviewId };
    },
    async undo(reviewId) {
      const response = await api.reviews[":id"].undo.$post({ param: { id: reviewId } });
      if (response.status === 409) return "not-undoable";
      if (!response.ok) throw new Error(`undo request failed with ${response.status}`);
      return "ok";
    },
    async edit(cardId, edit) {
      const response = await api.cards[":id"].$patch({ param: { id: cardId }, json: edit });
      if (!response.ok) throw new Error(`edit request failed with ${response.status}`);
    },
    async remove(cardId) {
      const response = await api.cards[":id"].$delete({ param: { id: cardId } });
      if (!response.ok) throw new Error(`delete request failed with ${response.status}`);
    },
  };
}
