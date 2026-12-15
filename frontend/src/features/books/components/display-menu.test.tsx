import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DisplayMenu } from "./display-menu";

function renderMenu() {
  const handlers = { onMode: vi.fn(), onFurigana: vi.fn() };
  render(<DisplayMenu mode="book" furigana="hover" {...handlers} />);
  return handlers;
}

describe("DisplayMenu", () => {
  it("keeps the reading settings out of the page until asked for", async () => {
    renderMenu();
    expect(screen.queryByRole("radiogroup", { name: "Layout" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Display options" }));
    expect(screen.getByRole("radiogroup", { name: "Layout" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Furigana" })).toBeTruthy();
  });

  it("changes the layout and the furigana", async () => {
    const { onMode, onFurigana } = renderMenu();
    await userEvent.click(screen.getByRole("button", { name: "Display options" }));
    await userEvent.click(screen.getByRole("radio", { name: "Dense" }));
    await userEvent.click(screen.getByRole("radio", { name: "Always" }));
    expect(onMode).toHaveBeenCalledWith("dense");
    expect(onFurigana).toHaveBeenCalledWith("always");
  });

  it("closes on Escape", async () => {
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: "Display options" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radiogroup", { name: "Layout" })).toBeNull();
  });
});
