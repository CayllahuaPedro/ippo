import { z } from "zod";

export type Translate = (
  text: string,
  to: string,
) => Promise<{ translation: string } | { error: "budget_exhausted" | "unavailable" }>;

type Options = {
  send?: (url: string, init: RequestInit) => Promise<Response>;
  timeoutMs?: number;
};

const ENDPOINT = "https://translation.googleapis.com/language/translate/v2";
const TIMEOUT_MS = 10_000;

const answered = z.object({
  data: z.object({ translations: z.array(z.object({ translatedText: z.string().min(1) })).min(1) }),
});
const refused = z.object({ error: z.object({ message: z.string() }) });

export function googleTranslator(apiKey: string, { send = fetch, timeoutMs = TIMEOUT_MS }: Options = {}): Translate {
  return async (text, to) => {
    try {
      const response = await send(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ q: text, source: "ja", target: to, format: "text" }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body: unknown = await response.json();
      if (response.ok) return { translation: answered.parse(body).data.translations[0]!.translatedText };

      const message = refused.safeParse(body).data?.error.message ?? "no reason given";
      console.error("[api] Google refused a translation", response.status, message);
      // Google answers 403 to every used-up quota; only the message names the daily one.
      if (response.status === 403 && /daily limit/i.test(message)) return { error: "budget_exhausted" };
    } catch (error) {
      console.error("[api] translation failed", String(error));
    }
    return { error: "unavailable" };
  };
}
