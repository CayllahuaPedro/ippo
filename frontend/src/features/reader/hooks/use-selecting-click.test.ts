import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useSelectingClick } from "./use-selecting-click";

function select(start: number, end: number) {
  const text = document.getElementById("text")!.firstChild!;
  getSelection()!.setBaseAndExtent(text, start, text, end);
}

describe("useSelectingClick", () => {
  beforeEach(() => {
    document.body.innerHTML = '<p id="text">駅前の古本屋</p>';
    getSelection()!.removeAllRanges();
  });

  const press = () => {
    const { result } = renderHook(() => useSelectingClick());
    result.current.onPointerDown();
    return result.current.selected;
  };

  it("is false for a plain click", () => {
    expect(press()()).toBe(false);
  });

  it("is true when the press selected text", () => {
    const selected = press();
    select(0, 2);
    expect(selected()).toBe(true);
  });

  it("is true when the press changed an earlier selection", () => {
    select(0, 2);
    const selected = press();
    select(3, 6);
    expect(selected()).toBe(true);
  });

  it("is false for a click that leaves an earlier selection as it was", () => {
    select(0, 2);
    expect(press()()).toBe(false);
  });
});
