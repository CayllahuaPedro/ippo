import { describe, expect, it, vi } from "vitest";
import { createTranslateClient } from "./translate-client";

function answering(respond: () => Response | Promise<Response>) {
  const fetch = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => respond());
  return { translate: createTranslateClient("http://api.test", fetch as typeof globalThis.fetch), fetch };
}

describe("createTranslateClient", () => {
  it("sends only the text and the language", async () => {
    const { translate, fetch } = answering(() => Response.json({ translation: "la lluvia" }));

    expect(await translate("雨", "es")).toEqual({ kind: "done", text: "la lluvia" });
    const [url, init] = fetch.mock.calls[0]!;
    expect(String(url)).toBe("http://api.test/api/translate");
    expect(JSON.parse(String(init?.body))).toEqual({ text: "雨", to: "es" });
    expect(init?.credentials).toBe("include");
  });

  it.each([
    ["signed out", 401, { error: "unauthorized" }, { kind: "signed-out" }],
    ["over the daily limit", 429, { error: "rate_limited", retryAfter: 60 }, { kind: "limit", retryAfter: 60 }],
    ["out of budget", 503, { error: "budget_exhausted" }, { kind: "budget" }],
    ["not configured", 503, { error: "unavailable" }, { kind: "failed" }],
    ["refused by Google", 502, { error: "unavailable" }, { kind: "failed" }],
  ])("tells %s apart", async (_name, status, body, expected) => {
    expect(await answering(() => Response.json(body, { status })).translate("雨", "es")).toEqual(expected);
  });

  it("fails without a network or a readable answer", async () => {
    expect(await answering(() => Promise.reject(new Error("offline"))).translate("雨", "es")).toEqual({ kind: "failed" });
    expect(await answering(() => new Response("<html>", { status: 503 })).translate("雨", "es")).toEqual({ kind: "failed" });
  });
});
