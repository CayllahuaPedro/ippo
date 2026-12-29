import { describe, expect, it, vi } from "vitest";
import { createBrowseClient } from "./browse-client";

const urlOf = (fetch: ReturnType<typeof vi.fn>) => new URL(String(fetch.mock.calls[0]![0]));

describe("createBrowseClient", () => {
  it("sends only the filters that are set", async () => {
    const fetch = vi.fn(async () => Response.json({ cards: [], total: 0 }));
    await createBrowseClient("http://api.test", fetch).cards({ text: "  ", deck: null, flag: null }, 0);
    expect(urlOf(fetch).search).toBe("?limit=50&offset=0");
  });

  it("sends the trimmed text, the deck, the flag and the offset", async () => {
    const fetch = vi.fn(async () => Response.json({ cards: [], total: 0 }));
    await createBrowseClient("http://api.test", fetch).cards({ text: " 猫 ", deck: "bk1", flag: 0 }, 50);
    expect(Object.fromEntries(urlOf(fetch).searchParams)).toEqual({
      limit: "50",
      offset: "50",
      q: "猫",
      deck: "bk1",
      flag: "0",
    });
  });

  it("reports a missing session, and fails on any other error", async () => {
    const answer = (status: number) => vi.fn(async () => Response.json({}, { status }));
    const filter = { text: "", deck: null, flag: null };
    expect(await createBrowseClient("http://api.test", answer(401)).cards(filter, 0)).toBe("signed-out");
    await expect(createBrowseClient("http://api.test", answer(500)).cards(filter, 0)).rejects.toThrow(/500/);
  });
});
