import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFileDrop } from "./use-file-drop";

function drag(type: string, dataTransfer: { types: string[]; files?: File[] }) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, "dataTransfer", { value: { files: [], ...dataTransfer } });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

describe("useFileDrop", () => {
  it("flags a file dragged anywhere over the page", () => {
    const { result } = renderHook(() => useFileDrop(vi.fn()));
    expect(result.current).toBe(false);
    drag("dragenter", { types: ["Files"] });
    expect(result.current).toBe(true);
  });

  it("ignores dragged text and links", () => {
    const { result } = renderHook(() => useFileDrop(vi.fn()));
    drag("dragenter", { types: ["text/plain"] });
    expect(result.current).toBe(false);
  });

  it("stays flagged while moving between elements and clears when the drag leaves", () => {
    const { result } = renderHook(() => useFileDrop(vi.fn()));
    drag("dragenter", { types: ["Files"] });
    drag("dragenter", { types: ["Files"] });
    drag("dragleave", { types: ["Files"] });
    expect(result.current).toBe(true);
    drag("dragleave", { types: ["Files"] });
    expect(result.current).toBe(false);
  });

  it("hands over dropped files and stops the browser opening them", () => {
    const onFiles = vi.fn();
    const { result } = renderHook(() => useFileDrop(onFiles));
    const file = new File(["本文。"], "a.epub");
    drag("dragenter", { types: ["Files"] });
    const drop = drag("drop", { types: ["Files"], files: [file] });
    expect(onFiles).toHaveBeenCalledWith([file]);
    expect(drop.defaultPrevented).toBe(true);
    expect(result.current).toBe(false);
  });
});
