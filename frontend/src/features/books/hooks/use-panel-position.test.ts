import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePanelPosition } from "./use-panel-position";

const rect = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height);

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  document.body.innerHTML = '<main><p data-paragraph="p0">駅前</p><p data-paragraph="p1">本屋</p></main>';
  document.querySelector("main")!.getBoundingClientRect = () => rect(0, -1000, 1000, 5000);
});
afterEach(() => {
  getSelection()!.removeAllRanges();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sits under text that was too long to mark, instead of at the top of the chapter", () => {
  const pane = { current: document.querySelector("main") };
  Range.prototype.getClientRects = () => [rect(400, 300, 100, 30)] as unknown as DOMRectList;
  getSelection()!.setBaseAndExtent(document.querySelector("p")!.firstChild!, 0, document.querySelectorAll("p")[1]!.firstChild!, 1);

  const { result } = renderHook(() => usePanelPosition(pane, { current: null }, "too-long"));

  expect(result.current.top).toBe(1344);
  expect(result.current.left).toBe(264);
});
