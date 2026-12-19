import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useAccount } from "../hooks/use-account";
import { AccountMenu } from "./account-menu";

vi.mock("../hooks/use-account", () => ({ useAccount: vi.fn() }));

const signOut = vi.fn();

function account(status: "loading" | "signed-out" | "signed-in", signingOut = false) {
  vi.mocked(useAccount).mockReturnValue({
    status,
    account: status === "signed-in" ? { name: "Ana Pérez", email: "ana@example.com", image: null } : null,
    signOut,
    signingOut,
  });
}

describe("AccountMenu", () => {
  it("renders nothing while the session loads", () => {
    account("loading");
    const { container } = render(<AccountMenu />);
    expect(container.innerHTML).toBe("");
  });

  it("links to the sign-in page when signed out", () => {
    account("signed-out");
    render(<AccountMenu />);
    expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/sign-in");
  });

  it("links to the account settings from the open menu", async () => {
    account("signed-in");
    render(<AccountMenu />);
    await userEvent.click(screen.getByRole("button", { name: "Account: Ana Pérez" }));
    expect(screen.getByRole("link", { name: "Account settings" }).getAttribute("href")).toBe("/sign-in");
  });

  it("opens the account details and signs out from them", async () => {
    account("signed-in");
    render(<AccountMenu />);
    const trigger = screen.getByRole("button", { name: "Account: Ana Pérez" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.textContent).toBe("A");

    await userEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("ana@example.com")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    account("signed-in");
    render(<AccountMenu />);
    const trigger = screen.getByRole("button", { name: "Account: Ana Pérez" });
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });

  it("closes when clicking outside", async () => {
    account("signed-in");
    render(
      <>
        <AccountMenu />
        <p>outside</p>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Account: Ana Pérez" });
    await userEvent.click(trigger);
    await userEvent.click(screen.getByText("outside"));
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows sign-out progress", async () => {
    account("signed-in", true);
    render(<AccountMenu />);
    await userEvent.click(screen.getByRole("button", { name: "Account: Ana Pérez" }));
    const button = screen.getByRole("button", { name: /signing out/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
