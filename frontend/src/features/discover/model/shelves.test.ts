import { describe, expect, it } from "vitest";
import type { ResourceKind } from "../types";
import { matchesFilter } from "./shelves";

describe("matchesFilter", () => {
  it("keeps everything under the all filter", () => {
    expect(matchesFilter("video", "all")).toBe(true);
  });

  it("keeps a matching kind", () => {
    expect(matchesFilter("book", "book")).toBe(true);
  });

  it("works for the start here kinds", () => {
    expect(matchesFilter<ResourceKind>("audio", "audio")).toBe(true);
    expect(matchesFilter<ResourceKind>("article", "audio")).toBe(false);
  });

  it("drops a kind that was not asked for", () => {
    expect(matchesFilter("book", "video")).toBe(false);
  });
});
