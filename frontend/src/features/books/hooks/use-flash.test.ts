import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFlash } from "./use-flash";

describe("useFlash", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows for a while, then hides", () => {
    const { result } = renderHook(() => useFlash(1000));
    expect(result.current.shown).toBe(false);
    act(() => result.current.flash());
    expect(result.current.shown).toBe(true);
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.shown).toBe(false);
  });

  it("restarts the time when flashed again", () => {
    const { result } = renderHook(() => useFlash(1000));
    act(() => result.current.flash());
    act(() => vi.advanceTimersByTime(800));
    act(() => result.current.flash());
    act(() => vi.advanceTimersByTime(800));
    expect(result.current.shown).toBe(true);
  });
});
