import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckClient } from "../types";
import { useDeckOptions } from "./use-deck-options";

const client = (options: DeckClient["options"]): DeckClient => ({
  decks: vi.fn(),
  options,
  saveOptions: vi.fn(),
});

describe("useDeckOptions", () => {
  it("loads the options of one deck", async () => {
    const api = client(vi.fn(async () => ({ newPerDay: 20, showTimer: true })));
    const { result } = renderHook(() => useDeckOptions("bk1", api));

    await waitFor(() => expect(result.current).toEqual({ newPerDay: 20, showTimer: true }));
    expect(api.options).toHaveBeenCalledWith("bk1");
  });

  it("has no options when studying every deck", () => {
    const api = client(vi.fn());
    const { result } = renderHook(() => useDeckOptions(undefined, api));

    expect(result.current).toBeNull();
    expect(api.options).not.toHaveBeenCalled();
  });

  it("has no options when they cannot be loaded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const options = vi.fn(async () => Promise.reject(new Error("down")));
    const { result } = renderHook(() => useDeckOptions("bk1", client(options)));

    await waitFor(() => expect(options).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });
});
