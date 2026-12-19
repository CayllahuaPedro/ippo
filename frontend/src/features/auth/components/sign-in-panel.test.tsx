import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAccount } from "../hooks/use-account";
import { useGoogleSignIn } from "../hooks/use-google-sign-in";
import { SignInPanel } from "./sign-in-panel";

vi.mock("../hooks/use-account", () => ({ useAccount: vi.fn() }));
vi.mock("../hooks/use-google-sign-in", () => ({ useGoogleSignIn: vi.fn() }));

const start = vi.fn();
const signOut = vi.fn();

function account(status: "loading" | "signed-out" | "signed-in") {
  vi.mocked(useAccount).mockReturnValue({
    status,
    account: status === "signed-in" ? { name: "Ana", email: "ana@example.com", image: null } : null,
    signOut,
    signingOut: false,
  });
}

function signIn(status: "idle" | "redirecting" | "failed") {
  vi.mocked(useGoogleSignIn).mockReturnValue({ status, start });
}

beforeEach(() => {
  account("signed-out");
  signIn("idle");
});

describe("SignInPanel", () => {
  it("starts the Google sign-in from its button", async () => {
    render(<SignInPanel />);
    await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("disables the button while redirecting", () => {
    signIn("redirecting");
    render(<SignInPanel />);
    const button = screen.getByRole("button", { name: /redirecting to google/i }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("says when the server cannot be reached", () => {
    signIn("failed");
    render(<SignInPanel />);
    expect(screen.getByRole("alert").textContent).toMatch(/couldn.t reach the ippo server/i);
  });

  it("explains an error returned by Google", () => {
    render(<SignInPanel error="access_denied" />);
    expect(screen.getByRole("alert").textContent).toMatch(/cancelled/i);
  });

  it("offers to continue or sign out when already signed in", async () => {
    account("signed-in");
    render(<SignInPanel />);
    expect(screen.getByText("ana@example.com")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue reading" }).getAttribute("href")).toBe("/reader");
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Continue with Google" })).toBeNull();
  });

  it("offers to delete the account only when signed in", () => {
    render(<SignInPanel />);
    expect(screen.queryByRole("button", { name: "Delete account" })).toBeNull();

    account("signed-in");
    render(<SignInPanel />);
    expect(screen.getByRole("button", { name: "Delete account" })).toBeTruthy();
  });
});
