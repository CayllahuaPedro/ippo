import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { type KnownWords, openKnownWords } from "../model/known-words-store";
import { useKnownWords } from "./use-known-words";

const freshStore = () => {
  const store = openKnownWords({ factory: new IDBFactory() });
  return () => store;
};

describe("useKnownWords", () => {
  it("loads the words already known on this device", async () => {
    const open = freshStore();
    await (await open()).add("jmdict:1");
    const { result } = renderHook(() => useKnownWords(open));
    await waitFor(() => expect(result.current.known).toEqual(new Set(["jmdict:1"])));
  });

  it("marks a word as known at once and keeps it for the next visit", async () => {
    const open = freshStore();
    const { result } = renderHook(() => useKnownWords(open));
    await act(() => result.current.markKnown("jmdict:1"));
    expect(result.current.known.has("jmdict:1")).toBe(true);

    const { result: later } = renderHook(() => useKnownWords(open));
    await waitFor(() => expect(later.current.known.has("jmdict:1")).toBe(true));
  });

  it("marks a known word as unknown again", async () => {
    const open = freshStore();
    await (await open()).add("jmdict:1");
    const { result } = renderHook(() => useKnownWords(open));
    await waitFor(() => expect(result.current.known.size).toBe(1));
    await act(() => result.current.markUnknown("jmdict:1"));
    expect(result.current.known.size).toBe(0);
    expect(await (await open()).list()).toEqual(new Set());
  });

  it("takes the mark back when the device cannot save it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const failing: KnownWords = {
      list: async () => new Set(),
      add: () => Promise.reject(new Error("quota")),
      remove: async () => {},
    };
    const open = async () => failing;
    const { result } = renderHook(() => useKnownWords(open));
    await act(() => result.current.markKnown("jmdict:1"));
    expect(result.current.known.has("jmdict:1")).toBe(false);
  });
});
