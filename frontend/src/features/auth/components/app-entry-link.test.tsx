import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAccount } from "../hooks/use-account";
import { AppEntryLink } from "./app-entry-link";

vi.mock("../hooks/use-account", () => ({ useAccount: vi.fn() }));

function account(status: "loading" | "signed-out" | "signed-in") {
  vi.mocked(useAccount).mockReturnValue({
    status,
    account:
      status === "signed-in"
        ? { name: "Ana", email: "ana@example.com", image: null }
        : null,
    signOut: vi.fn(),
    signingOut: false,
  });
}

const labels = { signIn: "Sign in", openApp: "Open app" };

describe("AppEntryLink", () => {
  it("sends a signed-out visitor to the sign-in page", () => {
    account("signed-out");
    render(<AppEntryLink {...labels} />);
    expect(
      screen.getByRole("link", { name: "Sign in" }).getAttribute("href"),
    ).toBe("/sign-in");
  });

  it("sends a signed-in learner straight into the app", () => {
    account("signed-in");
    render(<AppEntryLink {...labels} />);
    expect(
      screen.getByRole("link", { name: "Open app" }).getAttribute("href"),
    ).toBe("/review");
  });

  it("renders nothing while the session loads", () => {
    account("loading");
    const { container } = render(<AppEntryLink {...labels} />);
    expect(container.innerHTML).toBe("");
  });
});
