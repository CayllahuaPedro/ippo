import { API_URL, createApiClient } from "@/lib/api";
import type { BrowseClient } from "../types";
import { createReviewClient } from "./review-client";

export const PAGE_SIZE = 50;

export function createBrowseClient(baseUrl = API_URL, fetch?: typeof globalThis.fetch): BrowseClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });
  const { edit, remove } = createReviewClient(baseUrl, fetch);

  return {
    async cards({ text, deck, flag }, offset) {
      const q = text.trim();
      const response = await api.cards.$get({
        query: {
          limit: String(PAGE_SIZE),
          offset: String(offset),
          ...(q && { q }),
          ...(deck && { deck }),
          ...(flag !== null && { flag: String(flag) }),
        },
      });
      if ((response.status as number) === 401) return "signed-out";
      if (!response.ok) throw new Error(`cards request failed with ${response.status}`);
      const { cards, total } = await response.json();
      return { cards, total };
    },
    edit,
    remove,
  };
}
