import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChapterSelect } from "./chapter-select";

const titles = ["一", "二", "三", "四"];

function setup(current = 2) {
  const onGo = vi.fn();
  render(<ChapterSelect titles={titles} current={current} onGo={onGo} />);
  return { onGo, trigger: screen.getByRole("button", { name: /Chapter 3 of 4/ }) };
}

describe("ChapterSelect", () => {
  it("names the current chapter and keeps the contents closed", () => {
    const { trigger } = setup();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.textContent).toContain("三");
    expect(screen.queryByRole("dialog", { name: "Contents" })).toBeNull();
  });

  it("lists every chapter and marks the current one", async () => {
    const { trigger } = setup();
    await userEvent.click(trigger);
    const items = screen.getAllByRole("button", { name: /^\d+\s/ });
    expect(items).toHaveLength(4);
    expect(items[2]!.getAttribute("aria-current")).toBe("true");
    expect(items[0]!.getAttribute("aria-current")).toBeNull();
  });

  it("goes to the chosen chapter and closes", async () => {
    const { trigger, onGo } = setup();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole("button", { name: "4 四" }));
    expect(onGo).toHaveBeenCalledWith(3);
    expect(screen.queryByRole("dialog", { name: "Contents" })).toBeNull();
  });

  it("closes with Escape", async () => {
    const { trigger } = setup();
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Contents" })).toBeNull();
  });
});
