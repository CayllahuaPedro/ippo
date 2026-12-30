import { describe, expect, it, vi } from "vitest";
import { createCardClient } from "./card-client";
import type { MineRequest } from "./mine-request";

const request: MineRequest = {
  itemId: "jmdict:1",
  ambiguous: false,
  word: "雪",
  reading: "ゆき",
  gloss: "snow",
  sentence: "雪が降る。", translation: "",
  pitchAccent: null,
  sentenceRuby: null,
  source: { kind: "epub", title: "本", url: "http://app.test/reader/b1", position: "chapter 1, paragraph 2" },
};

const json = (body: unknown, status = 200) => Response.json(body, { status });
const asRequest = (input: RequestInfo | URL, init?: RequestInit) => new Request(input, init);

describe("createCardClient", () => {
  it("checks whether a word is already in the deck with the session cookie", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(asRequest(input, init).url).toBe("http://api.test/api/cards?itemId=jmdict%3A1");
      expect(init?.credentials).toBe("include");
      return json({ cards: [{ id: "c1" }] });
    });
    expect(await createCardClient("http://api.test", fetch).status("jmdict:1")).toBe("mined");
  });

  it("reports idle when the word is not in the deck or the check fails", async () => {
    expect(await createCardClient("http://api.test", vi.fn(async () => json({ cards: [] }))).status("jmdict:1")).toBe("idle");
    expect(await createCardClient("http://api.test", vi.fn(async () => json({}, 500))).status("jmdict:1")).toBe("idle");
    const offline = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await createCardClient("http://api.test", offline).status("jmdict:1")).toBe("idle");
  });

  it("reports a missing session as signed out", async () => {
    const fetch = vi.fn(async () => json({ error: "unauthorized" }, 401));
    const client = createCardClient("http://api.test", fetch);
    expect(await client.status("jmdict:1")).toBe("signed-out");
    expect(await client.mine(request)).toBe("signed-out");
    expect(await client.deck()).toBe("signed-out");
  });

  it("posts the card", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = asRequest(input, init);
      expect(req.method).toBe("POST");
      expect(req.url).toBe("http://api.test/api/cards");
      expect(await req.json()).toEqual(request);
      return json({ card: {} }, 201);
    });
    expect(await createCardClient("http://api.test", fetch).mine(request)).toBe("mined");
  });

  it("reports a failed save", async () => {
    expect(await createCardClient("http://api.test", vi.fn(async () => json({}, 500))).mine(request)).toBe("failed");
  });

  it("lists the item ids already in the deck", async () => {
    const fetch = vi.fn(async () => json({ cards: [{ itemId: "jmdict:1" }, { itemId: "jmdict:2" }] }));
    expect(await createCardClient("http://api.test", fetch).deck()).toEqual(new Set(["jmdict:1", "jmdict:2"]));
  });

  it("treats an unreachable deck as empty", async () => {
    const fetch = vi.fn(async () => json({}, 500));
    expect(await createCardClient("http://api.test", fetch).deck()).toEqual(new Set());
  });
});
