import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useKeyShortcut } from "./use-key-shortcut";

const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init }));

describe("useKeyShortcut", () => {
  it("runs the action on its key, either case", () => {
    const onPress = vi.fn();
    renderHook(() => useKeyShortcut("k", onPress, true));
    press("k");
    press("K", { shiftKey: true });
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it("ignores other keys and modified presses", () => {
    const onPress = vi.fn();
    renderHook(() => useKeyShortcut("k", onPress, true));
    press("j");
    press("k", { ctrlKey: true });
    press("k", { metaKey: true });
    press("k", { altKey: true });
    press("k", { repeat: true });
    expect(onPress).not.toHaveBeenCalled();
  });

  it("leaves typing in a field alone", () => {
    const onPress = vi.fn();
    const input = document.body.appendChild(document.createElement("input"));
    renderHook(() => useKeyShortcut("k", onPress, true));
    press("k", {}, input);
    expect(onPress).not.toHaveBeenCalled();
    input.remove();
  });

  it("does nothing while disabled", () => {
    const onPress = vi.fn();
    renderHook(() => useKeyShortcut("k", onPress, false));
    press("k");
    expect(onPress).not.toHaveBeenCalled();
  });
});
