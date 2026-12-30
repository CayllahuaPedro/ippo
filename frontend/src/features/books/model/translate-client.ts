import type { TranslateLanguage } from "@ippo/api/translate-languages";
import { API_URL, createApiClient } from "@/lib/api";

export type Translation =
  | { kind: "done"; text: string }
  | { kind: "signed-out" }
  | { kind: "limit"; retryAfter: number }
  | { kind: "budget" }
  | { kind: "failed" };

export type Translate = (text: string, to: string) => Promise<Translation>;

type Answer = { translation?: string; error?: string; retryAfter?: number };

export function createTranslateClient(baseUrl = API_URL, fetch?: typeof globalThis.fetch): Translate {
  const api = createApiClient(baseUrl, { init: { credentials: "include" }, ...(fetch && { fetch }) });

  return async (text, to) => {
    try {
      const response = await api.translate.$post({ json: { text, to: to as TranslateLanguage } });
      if ((response.status as number) === 401) return { kind: "signed-out" };
      const { translation, error, retryAfter = 0 } = (await response.json()) as Answer;
      if (translation) return { kind: "done", text: translation };
      if (error === "rate_limited") return { kind: "limit", retryAfter };
      if (error === "budget_exhausted") return { kind: "budget" };
    } catch (error) {
      console.warn("[ippo] translation failed", error);
    }
    return { kind: "failed" };
  };
}
