import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDeleteAccount } from "../hooks/use-delete-account";
import type { DeleteAccountStatus } from "../types";
import { DeleteAccount } from "./delete-account";

vi.mock("../hooks/use-delete-account", () => ({ useDeleteAccount: vi.fn() }));

const deleteAccount = vi.fn();
const signOut = vi.fn();

function deletion(status: DeleteAccountStatus) {
  vi.mocked(useDeleteAccount).mockReturnValue({ status, deleteAccount });
}

beforeEach(() => {
  vi.clearAllMocks();
  deletion("idle");
});

describe("DeleteAccount", () => {
  it("asks for confirmation before deleting", async () => {
    render(<DeleteAccount signOut={signOut} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.getByText(/can.t be undone/i)).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });

  it("goes back without deleting on cancel", async () => {
    render(<DeleteAccount signOut={signOut} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeTruthy();
  });

  it("disables the button while deleting", async () => {
    deletion("deleting");
    render(<DeleteAccount signOut={signOut} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    const button = screen.getByRole("button", { name: "Deleting…" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it("asks to sign in again when the session is too old", async () => {
    deletion("needs-fresh-sign-in");
    render(<DeleteAccount signOut={signOut} />);

    expect(screen.getByRole("alert").textContent).toMatch(/sign in again/i);
    await userEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it("says when the deletion failed", async () => {
    deletion("failed");
    render(<DeleteAccount signOut={signOut} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(screen.getByRole("alert").textContent).toMatch(/couldn.t delete/i);
  });
});
