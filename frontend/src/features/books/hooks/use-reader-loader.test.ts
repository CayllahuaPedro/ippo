import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createChannel } from "../model/progress-channel";
import { type EngineProgress, SHOW_AFTER_MS } from "../model/reader-loader";
import { useReaderLoader } from "./use-reader-loader";

const analysing = { analysis: "loading" as const, analysed: 0, paragraphs: 4 };

describe("useReaderLoader", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows the install as soon as the dictionary starts downloading", () => {
    const channel = createChannel<EngineProgress>({ stage: "preparing" });
    const { result } = renderHook(() => useReaderLoader(analysing, channel));
    expect(result.current.visible).toBe(false);
    act(() => channel.set({ stage: "downloading", loaded: 1, total: 4 }));
    expect(result.current.visible).toBe(true);
    expect(result.current.view).toMatchObject({ label: "Downloading dictionary", fraction: 0.25 });
  });

  it("stays hidden on a quick load so it does not flash", () => {
    const channel = createChannel<EngineProgress>({ stage: "preparing" });
    const { result, rerender } = renderHook((props) => useReaderLoader(props, channel), {
      initialProps: analysing,
    });
    act(() => vi.advanceTimersByTime(SHOW_AFTER_MS / 2));
    act(() => channel.set({ stage: "ready", installed: false }));
    rerender({ analysis: "ready" as never, analysed: 4, paragraphs: 4 });
    expect(result.current.visible).toBe(false);
    expect(result.current.view.status).toBe("ready");
  });

  it("shows a slow routine load after the delay", () => {
    const channel = createChannel<EngineProgress>({ stage: "preparing" });
    const { result } = renderHook(() => useReaderLoader(analysing, channel));
    act(() => vi.advanceTimersByTime(SHOW_AFTER_MS));
    expect(result.current.visible).toBe(true);
  });

  it("keeps the analysis after a fresh install marked as first time", () => {
    const channel = createChannel<EngineProgress>({ stage: "saving", done: 1, total: 2 });
    const { result } = renderHook(() => useReaderLoader({ ...analysing, analysis: "analysing" }, channel));
    act(() => channel.set({ stage: "ready", installed: true }));
    expect(result.current.view).toMatchObject({ stage: "analysing", firstTime: true });
    expect(result.current.visible).toBe(true);
  });

  it("does not call a dictionary installed on an earlier page first time", () => {
    const channel = createChannel<EngineProgress>({ stage: "ready", installed: true });
    const { result } = renderHook(() => useReaderLoader({ ...analysing, analysis: "analysing" }, channel));
    expect(result.current.view.firstTime).toBe(false);
    expect(result.current.visible).toBe(false);
  });
});
