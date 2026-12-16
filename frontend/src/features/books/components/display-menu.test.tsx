import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TextSize } from "@/features/reader";
import { DisplayMenu } from "./display-menu";

function renderMenu({ textSize = 23 }: { textSize?: TextSize } = {}) {
  const handlers = {
    onMode: vi.fn(),
    onFurigana: vi.fn(),
    onTextSize: vi.fn(),
    onFont: vi.fn(),
    onExplainIn: vi.fn(),
  };
  render(<DisplayMenu mode="book" furigana="hover" textSize={textSize} font="gothic" explainIn="es" {...handlers} />);
  return handlers;
}

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Display options" }));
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

  it("chooses the language the tutor explains in", async () => {
    const { onExplainIn } = renderMenu();
    await openMenu();
    const group = screen.getByRole("radiogroup", { name: "Explanations" });
    expect(within(group).getByRole("radio", { name: "Español" })).toBeTruthy();
    await userEvent.click(within(group).getByRole("radio", { name: "English" }));
    expect(onExplainIn).toHaveBeenCalledWith("en");
  });

  it("closes on Escape", async () => {
    renderMenu();
    await userEvent.click(screen.getByRole("button", { name: "Display options" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("radiogroup", { name: "Layout" })).toBeNull();
  });

  it("steps the text size up and down", async () => {
    const { onTextSize } = renderMenu();
    await openMenu();
    expect(screen.getByText("4 of 6")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Larger text" }));
    await userEvent.click(screen.getByRole("button", { name: "Smaller text" }));
    expect(onTextSize).toHaveBeenNthCalledWith(1, 26);
    expect(onTextSize).toHaveBeenNthCalledWith(2, 20);
  });

  it("stops stepping at the largest size", async () => {
    renderMenu({ textSize: 30 });
    await openMenu();
    expect(screen.getByRole("button", { name: "Larger text" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Smaller text" })).toHaveProperty("disabled", false);
  });

  it("previews the text at the chosen size", async () => {
    renderMenu({ textSize: 18 });
    await openMenu();
    expect(screen.getByTestId("text-preview").style.fontSize).toBe("18px");
  });

  it("offers four Japanese faces and picks one", async () => {
    const { onFont } = renderMenu();
    await openMenu();
    const group = screen.getByRole("radiogroup", { name: "Japanese font" });
    expect(within(group).getAllByRole("radio")).toHaveLength(4);
    expect(within(group).getByRole("radio", { name: "Gothic" }).getAttribute("aria-checked")).toBe("true");
    await userEvent.click(within(group).getByRole("radio", { name: "Textbook" }));
    expect(onFont).toHaveBeenCalledWith("textbook");
  });
});
