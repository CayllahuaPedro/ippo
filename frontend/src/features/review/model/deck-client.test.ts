import { describe, expect, it, vi } from "vitest";
import { createDeckClient } from "./deck-client";

const deck = {
  id: "Ab-12_x",
  title: "吾輩は猫である",
  kind: "epub",
  counts: { new: 2, learning: 1, due: 0 },
  total: 9,
  nextDueAt: null,
};

const tokyo = () => "Asia/Tokyo";
const requestOf = (input: RequestInfo | URL, init?: RequestInit) => new Request(input, init);

describe("createDeckClient", () => {
  it("lists the decks for the learner's study day, with the session cookie", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(requestOf(input, init).url).toBe("http://api.test/api/decks?tz=Asia%2FTokyo");
      expect(init?.credentials).toBe("include");
      return Response.json({ decks: [deck] });
    });
    expect(await createDeckClient("http://api.test", fetch, tokyo).decks()).toEqual({ decks: [deck] });
  });

  it("reports a missing session as signed out", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 }));
    expect(await createDeckClient("http://api.test", fetch).decks()).toBe("signed-out");
  });

  it("throws when the server fails", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 500 }));
    await expect(createDeckClient("http://api.test", fetch).decks()).rejects.toThrow();
  });

  it("loads one deck's options", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(requestOf(input, init).url).toBe("http://api.test/api/decks/Ab-12_x/options");
      return Response.json({ options: { newPerDay: 20, showTimer: false } });
    });
    expect(await createDeckClient("http://api.test", fetch).options("Ab-12_x")).toEqual({
      newPerDay: 20,
      showTimer: false,
    });
  });

  it("reports the options of a deck the learner does not have as missing", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "deck not found" }, { status: 404 }));
    expect(await createDeckClient("http://api.test", fetch).options("nope")).toBe("missing");
  });

  it("reports options without a session as signed out", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 }));
    expect(await createDeckClient("http://api.test", fetch).options("Ab-12_x")).toBe("signed-out");
  });

  it("saves one deck's options", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = requestOf(input, init);
      expect(req.url).toBe("http://api.test/api/decks/Ab-12_x/options");
      expect(req.method).toBe("PUT");
      expect(await req.json()).toEqual({ newPerDay: 5, showTimer: true });
      return Response.json({ options: { newPerDay: 5, showTimer: true } });
    });
    expect(
      await createDeckClient("http://api.test", fetch).saveOptions("Ab-12_x", { newPerDay: 5, showTimer: true }),
    ).toEqual({ newPerDay: 5, showTimer: true });
  });

  it("throws when the options fail to save", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 400 }));
    await expect(
      createDeckClient("http://api.test", fetch).saveOptions("Ab-12_x", { newPerDay: 51, showTimer: false }),
    ).rejects.toThrow();
  });
});
