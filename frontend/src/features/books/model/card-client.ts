import { API_URL, createApiClient } from "@/lib/api";
import type { MineState } from "../types";
import type { MineRequest } from "./mine-request";

export type CardClient = {
  status(itemId: string): Promise<MineState>;
  mine(request: MineRequest): Promise<MineState>;
  deck(): Promise<Set<string> | "signed-out">;
};

const UNAUTHORIZED = 401;

export function createCardClient(baseUrl = API_URL, fetch?: typeof globalThis.fetch): CardClient {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return {
    async status(itemId) {
      try {
        const response = await api.cards.$get({ query: { itemId } });
        if ((response.status as number) === UNAUTHORIZED) return "signed-out";
        if (!response.ok) return "idle";
        const { cards } = await response.json();
        return cards.length > 0 ? "mined" : "idle";
      } catch {
        return "idle";
      }
    },

    async mine(request) {
      try {
        const response = await api.cards.$post({ json: request });
        if ((response.status as number) === UNAUTHORIZED) return "signed-out";
        return response.ok ? "mined" : "failed";
      } catch {
        return "failed";
      }
    },

    async deck() {
      try {
        const response = await api.cards.$get({ query: {} });
        if ((response.status as number) === UNAUTHORIZED) return "signed-out";
        if (!response.ok) return new Set();
        const { cards } = await response.json();
        return new Set(cards.map((card) => card.itemId));
      } catch {
        return new Set();
      }
    },
  };
}
