import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useElapsedSeconds } from "./use-elapsed-seconds";

describe("useElapsedSeconds", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts the whole seconds since it started", () => {
    const { result } = renderHook(() => useElapsedSeconds());
    expect(result.current).toBe(0);

    act(() => vi.advanceTimersByTime(65_000));

    expect(result.current).toBe(65);
  });
});
