import { afterAll, beforeAll, describe, expect, it, type Mock, spyOn } from "bun:test";
import { googleTranslator } from "../src/translator";

type Seen = { url: string; headers: Headers; body: unknown };

const KEY = "google-secret-key";
const translated = (translatedText: string) => Response.json({ data: { translations: [{ translatedText }] } });
const refused = (status: number, message: string) => Response.json({ error: { code: status, message } }, { status });

function translator(respond: () => Response | Promise<Response>, timeoutMs?: number) {
  const seen: Seen[] = [];
  const translate = googleTranslator(KEY, {
    send: async (url, init) => {
      seen.push({ url, headers: new Headers(init.headers), body: JSON.parse(String(init.body)) });
      const aborted = new Promise<never>((_, reject) =>
        init.signal?.addEventListener("abort", () => reject(init.signal?.reason)),
      );
      return Promise.race([respond(), aborted]);
    },
    ...(timeoutMs && { timeoutMs }),
  });
  return { translate, seen };
}

describe("googleTranslator", () => {
  let logged: Mock<typeof console.error>;
  beforeAll(() => {
    logged = spyOn(console, "error").mockImplementation(() => {});
  });
  afterAll(() => logged.mockRestore());

  it("asks for plain text from Japanese and keeps the key out of the URL", async () => {
    const { translate, seen } = translator(() => translated("la lluvia"));

    expect(await translate("雨", "es")).toEqual({ translation: "la lluvia" });
    expect(seen).toHaveLength(1);
    expect(seen[0]!.body).toEqual({ q: "雨", source: "ja", target: "es", format: "text" });
    expect(seen[0]!.headers.get("x-goog-api-key")).toBe(KEY);
    expect(seen[0]!.url).not.toContain(KEY);
  });

  it("tells a used-up day apart from every other failure", async () => {
    const { translate } = translator(() => refused(403, "Daily Limit Exceeded"));
    expect(await translate("雨", "es")).toEqual({ error: "budget_exhausted" });
  });

  const failures: [string, () => Response | Promise<Response>][] = [
    ["a per-minute limit", () => refused(403, "User Rate Limit Exceeded")],
    ["a rejected key", () => refused(400, "API key not valid. Please pass a valid API key.")],
    ["a server error", () => new Response("oops", { status: 500 })],
    ["an answer that is not JSON", () => new Response("<html>")],
    ["an answer without a translation", () => Response.json({ data: { translations: [] } })],
    ["an empty translation", () => translated("")],
    ["a network failure", () => Promise.reject(new Error("connection refused"))],
  ];
  for (const [name, respond] of failures) {
    it(`is unavailable after ${name}`, async () => {
      expect(await translator(respond).translate("雨", "es")).toEqual({ error: "unavailable" });
    });
  }

  it("gives up on an answer that never comes", async () => {
    const { translate } = translator(() => new Promise<Response>(() => {}), 10);
    expect(await translate("雨", "es")).toEqual({ error: "unavailable" });
  });
});
