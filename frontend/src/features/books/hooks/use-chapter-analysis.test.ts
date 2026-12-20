import { renderHook, waitFor } from "@testing-library/react";
import type { RenderToken } from "ippo-extension/core/annotate";
import { describe, expect, it, vi } from "vitest";
import type { JpEngine } from "../model/jp-engine";
import { useChapterAnalysis } from "./use-chapter-analysis";

const tokenOf = (text: string): RenderToken => ({ surface: text, ruby: null, pattern: "unknown", basicForm: text });

const engineThat = (analyze: JpEngine["analyze"]) =>
  async (): Promise<JpEngine> => ({ analyze, lookup: vi.fn() });

describe("useChapterAnalysis", () => {
  it("analyses every paragraph, starting where the reader is", async () => {
    const seen: string[] = [];
    const load = engineThat(async (text) => {
      seen.push(text);
      return [tokenOf(text)];
    });
    const texts = ["一", "二", "三"];
    const { result } = renderHook(() => useChapterAnalysis(texts, 1, {}, load));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(seen).toEqual(["二", "三", "一"]);
    expect(result.current.tokens.map((t) => t?.[0].surface)).toEqual(["一", "二", "三"]);
  });

  it("reads names with the book's ruby", async () => {
    const names = { 余接: "よつぎ" };
    const given: unknown[] = [];
    const load = engineThat(async (text, bookNames) => {
      given.push(bookNames);
      return [tokenOf(text)];
    });
    const texts = ["一"];
    const { result } = renderHook(() => useChapterAnalysis(texts, 0, names, load));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(given).toEqual([names]);
  });

  it("keeps the plain text when the dictionary cannot load", async () => {
    const load = async (): Promise<JpEngine> => {
      throw new Error("offline");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const texts = ["一"];
    const { result } = renderHook(() => useChapterAnalysis(texts, 0, {}, load));
    await waitFor(() => expect(result.current.status).toBe("failed"));
    expect(result.current.tokens).toEqual([null]);
  });

  it("waits for text", () => {
    const load = engineThat(async () => []);
    const { result } = renderHook(() => useChapterAnalysis(null, 0, {}, load));
    expect(result.current).toEqual({ status: "idle", tokens: [] });
  });
});
