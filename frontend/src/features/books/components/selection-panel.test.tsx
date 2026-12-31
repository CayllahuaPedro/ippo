import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tutor = vi.hoisted(() => ({ tutorAvailable: true }));
vi.mock("@/features/tutor", () => tutor);

const { SelectionPanel } = await import("./selection-panel");

beforeEach(() => {
  tutor.tutorAvailable = true;
});

function open(view: "bar" | "look-up" | "translate" | "too-long", desktop = true) {
  const props = { onShow: vi.fn(), onExplain: vi.fn(), onClose: vi.fn() };
  render(
    <SelectionPanel text="古本屋" view={view} desktop={desktop} position={{ left: 0, top: 0 }} {...props}>
      <p>the view</p>
    </SelectionPanel>,
  );
  return props;
}

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("SelectionPanel", () => {
  it("offers the three actions, with nothing open yet", async () => {
    const { onShow, onExplain } = open("bar");
    expect(screen.queryByText("the view")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Look up" }));
    await userEvent.click(screen.getByRole("button", { name: "Translate" }));
    await userEvent.click(screen.getByRole("button", { name: "Explain" }));

    expect(onShow.mock.calls).toEqual([["look-up"], ["translate"]]);
    expect(onExplain).toHaveBeenCalledOnce();
  });

  it("shows which view is open, and closes", async () => {
    const { onClose } = open("look-up");
    expect(screen.getByText("the view")).toBeTruthy();
    expect(pressed("Look up")).toBe("true");
    expect(pressed("Translate")).toBe("false");

    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("leaves Explain out when there is no tutor to ask", () => {
    tutor.tutorAvailable = false;
    open("bar");
    expect(screen.queryByRole("button", { name: "Explain" })).toBeNull();
  });

  it("asks for less text when there is too much", () => {
    open("too-long");
    expect(screen.getByText("Select less text.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Translate" })).toBeNull();
  });

  it("does not take the focus from the text while it is only a bar", () => {
    open("bar");
    expect(document.activeElement).toBe(document.body);
  });

  it("repeats the text on a phone, where the page may be covered", () => {
    open("bar", false);
    expect(screen.getByText("古本屋")).toBeTruthy();
  });
});
