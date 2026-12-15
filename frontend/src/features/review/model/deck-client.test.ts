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

describe("createDeckClient", () => {
  it("lists the decks with the session cookie", async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(new Request(input, init).url).toBe("http://api.test/decks");
      expect(init?.credentials).toBe("include");
      return Response.json({ decks: [deck] });
    });
    expect(await createDeckClient("http://api.test", fetch).decks()).toEqual({ decks: [deck] });
  });

  it("reports a missing session as signed out", async () => {
    const fetch = vi.fn(async () => Response.json({ error: "unauthorized" }, { status: 401 }));
    expect(await createDeckClient("http://api.test", fetch).decks()).toBe("signed-out");
  });

  it("throws when the server fails", async () => {
    const fetch = vi.fn(async () => Response.json({}, { status: 500 }));
    await expect(createDeckClient("http://api.test", fetch).decks()).rejects.toThrow();
  });
});
