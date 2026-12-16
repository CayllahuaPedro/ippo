import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useTutorDock } from "./use-tutor-dock";

const TOPIC = { bookId: "book-1", bookTitle: "こころ", sentence: "今しかない。", focusWord: "しか" };

describe("useTutorDock", () => {
  it("starts closed", () => {
    const { result } = renderHook(() => useTutorDock({ explain: vi.fn() }, vi.fn()));

    expect(result.current.open).toBe(false);
  });

  it("closes the dictionary, asks the tutor and opens it", () => {
    const explain = vi.fn();
    const clearPick = vi.fn();
    const { result } = renderHook(() => useTutorDock({ explain }, clearPick));

    act(() => result.current.explain(TOPIC));

    expect(clearPick).toHaveBeenCalledOnce();
    expect(explain).toHaveBeenCalledWith(TOPIC);
    expect(result.current.open).toBe(true);
  });

  it("closes again", () => {
    const { result } = renderHook(() => useTutorDock({ explain: vi.fn() }, vi.fn()));
    act(() => result.current.explain(TOPIC));

    act(() => result.current.close());

    expect(result.current.open).toBe(false);
  });
});
