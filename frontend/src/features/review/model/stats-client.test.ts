import { describe, expect, it, vi } from "vitest";
import { createStatsClient } from "./stats-client";

const lima = () => "America/Lima";
const empty = { heatmap: [], forecast: [], retention: [] };

describe("createStatsClient", () => {
  it("asks for the learner's own days, and for one deck when chosen", async () => {
    const urls: string[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL) => {
      urls.push(new URL(String(input)).search);
      return Response.json(empty);
    });
    const client = createStatsClient("http://api.test", fetch, lima);
    expect(await client.stats(null)).toEqual(empty);
    await client.stats("bk1");
    expect(urls).toEqual(["?tz=America%2FLima", "?tz=America%2FLima&deck=bk1"]);
  });

  it("reports a missing session, and fails on any other error", async () => {
    const answer = (status: number) => vi.fn(async () => Response.json({}, { status }));
    expect(await createStatsClient("http://api.test", answer(401)).stats(null)).toBe("signed-out");
    await expect(createStatsClient("http://api.test", answer(500)).stats(null)).rejects.toThrow(/500/);
  });
});
