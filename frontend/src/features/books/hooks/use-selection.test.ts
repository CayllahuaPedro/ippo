import { act, fireEvent, renderHook } from "@testing-library/react";
import type { RenderToken } from "ippo-extension/core/annotate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSelection } from "./use-selection";

const TEXT = "古本屋は雨。";
const token = (surface: string): RenderToken => ({ surface, ruby: null, pattern: "unknown", basicForm: surface });
const TOKENS = ["古本", "屋", "は", "雨", "。"].map(token);

function setUp(tokens: (RenderToken[] | null)[] = [TOKENS]) {
  document.body.innerHTML = `<div id="text"><p data-paragraph="p0">${TEXT}</p></div><button>outside</button>`;
  const root = { current: document.getElementById("text") as HTMLDivElement };
  const texts = [TEXT];
  return renderHook((props) => useSelection({ root, texts, ...props }), {
    initialProps: { tokens, awaiting: tokens[0] === null },
  });
}

const words = () => document.querySelector("p")!.firstChild!;
function browserSelects(start: number, end: number) {
  getSelection()!.setBaseAndExtent(words(), start, words(), end);
  fireEvent(document, new Event("selectionchange"));
}
const pointer = (type: "pointerdown" | "pointerup", pointerType: string) =>
  fireEvent(document.body, Object.assign(new Event(type, { bubbles: true }), { pointerType }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  getSelection()!.removeAllRanges();
  vi.useRealTimers();
});

describe("useSelection", () => {
  it("reads a mouse selection when the button is released, not before", () => {
    const { result } = setUp();
    pointer("pointerdown", "mouse");
    act(() => browserSelects(1, 3));
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.selected).toBeNull();

    pointer("pointerup", "mouse");
    act(() => vi.advanceTimersByTime(0));

    expect(result.current.selected).toMatchObject({ text: "古本屋", raw: "本屋", pending: false });
    expect(result.current.state).toMatchObject({ view: "bar" });
  });

  it("selects the whole paragraph on a triple click, which Chrome stops at the first furigana", () => {
    const { result } = setUp();
    act(() => browserSelects(0, 1));
    act(() => {
      fireEvent.click(document.querySelector("p")!, { detail: 3 });
      fireEvent(document, new Event("selectionchange"));
      vi.advanceTimersByTime(350);
    });
    expect(result.current.selected?.text).toBe(TEXT);
  });

  it("does not wait when Chrome reports the change after the mouse is released", () => {
    const { result } = setUp();
    pointer("pointerdown", "mouse");
    act(() => browserSelects(1, 3));
    pointer("pointerup", "mouse");
    act(() => browserSelects(1, 3));
    act(() => vi.advanceTimersByTime(5));

    expect(result.current.selected?.text).toBe("古本屋");
    expect(result.current.selecting).toBe(false);
  });

  it("waits for a phone's handles to settle", () => {
    const { result } = setUp();
    act(() => browserSelects(0, 2));
    act(() => vi.advanceTimersByTime(300));
    act(() => browserSelects(0, 3));
    act(() => vi.advanceTimersByTime(300));
    expect(result.current.selected).toBeNull();
    expect(result.current.selecting).toBe(true);

    act(() => vi.advanceTimersByTime(50));
    expect(result.current.selected?.text).toBe("古本屋");
    expect(result.current.selecting).toBe(false);
  });

  it("does not read the same browser selection again after a click elsewhere", () => {
    const { result } = setUp();
    act(() => browserSelects(0, 3));
    act(() => vi.advanceTimersByTime(350));
    act(() => result.current.show("tutor"));
    act(() => result.current.tap({ paragraph: "p0", start: 4, end: 5 }));

    pointer("pointerdown", "mouse");
    pointer("pointerup", "mouse");
    act(() => vi.advanceTimersByTime(0));

    expect(result.current.selected?.text).toBe("雨");
  });

  it("keeps text selected before the page was read, and grows it afterwards", () => {
    const { result, rerender } = setUp([null]);
    act(() => browserSelects(1, 3));
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.selected).toMatchObject({ text: "本屋", pending: true });

    rerender({ tokens: [TOKENS], awaiting: false });
    expect(result.current.selected).toMatchObject({ text: "古本屋", raw: "本屋", pending: false });
  });

  it("leaves the phone's handles on text not analysed yet, so it can still be extended", () => {
    const { result } = setUp([null]);
    act(() => browserSelects(0, 2));
    act(() => vi.advanceTimersByTime(350));
    expect(getSelection()!.isCollapsed).toBe(false);

    act(() => browserSelects(0, 5));
    act(() => vi.advanceTimersByTime(350));
    expect(result.current.selected?.text).toBe("古本屋は雨");
  });

  it("keeps the same selection when the rest of the chapter finishes", () => {
    const { result, rerender } = setUp([TOKENS]);
    rerender({ tokens: [TOKENS], awaiting: true });
    act(() => result.current.tap({ paragraph: "p0", start: 0, end: 2 }));
    const before = result.current.selected;

    rerender({ tokens: [TOKENS], awaiting: false });
    expect(result.current.selected).toBe(before);
  });

  it("lets a drag begin or end on furigana, only while it lasts", () => {
    setUp();
    const text = document.getElementById("text")!;
    pointer("pointerdown", "mouse");
    expect(text.hasAttribute("data-dragging")).toBe(true);
    pointer("pointerup", "mouse");
    expect(text.hasAttribute("data-dragging")).toBe(false);
  });

  it("offers nothing for spaces alone", () => {
    const { result } = setUp([["　", "古"].map(token)]);
    act(() => result.current.tap({ paragraph: "p0", start: 0, end: 1 }));
    expect(result.current.selected).toBeNull();
  });

  it("clears the browser's selection along with its own", () => {
    const { result } = setUp();
    act(() => browserSelects(0, 3));
    act(() => vi.advanceTimersByTime(350));

    act(() => result.current.clear());

    expect(result.current.selected).toBeNull();
    expect(getSelection()!.isCollapsed).toBe(true);
  });

  it("closes the tutor with Escape, and then clears", () => {
    const { result } = setUp();
    act(() => result.current.tap({ paragraph: "p0", start: 0, end: 2 }));
    act(() => result.current.show("tutor"));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(result.current.selected).not.toBeNull();
    expect(result.current.view).toBe("bar");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(result.current.selected).toBeNull();
  });

  it("leaves Escape to the keyboard while Japanese is being typed", () => {
    const { result } = setUp();
    act(() => result.current.openTutor(false));
    fireEvent.keyDown(document, { key: "Escape", isComposing: true });
    expect(result.current.view).toBe("tutor");
  });
});
