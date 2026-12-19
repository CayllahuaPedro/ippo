import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeleteAccountClient } from "../types";
import { useDeleteAccount } from "./use-delete-account";

function fakeClient(error: { code?: string } | null = null) {
  return { deleteUser: vi.fn().mockResolvedValue({ error }) } satisfies DeleteAccountClient;
}

describe("useDeleteAccount", () => {
  it("deletes the account, tells the extension to forget the token and leaves", async () => {
    const client = fakeClient();
    const handoff = vi.fn().mockResolvedValue(true);
    const leave = vi.fn();
    const { result } = renderHook(() => useDeleteAccount(client, handoff, leave));

    await act(() => result.current.deleteAccount());

    expect(client.deleteUser).toHaveBeenCalledTimes(1);
    expect(handoff).toHaveBeenCalledWith({ type: "ippo:signed-out" });
    expect(leave).toHaveBeenCalledTimes(1);
  });

  it("asks for a fresh sign-in when the session is too old", async () => {
    const leave = vi.fn();
    const { result } = renderHook(() =>
      useDeleteAccount(fakeClient({ code: "SESSION_EXPIRED" }), vi.fn(), leave),
    );

    await act(() => result.current.deleteAccount());

    expect(result.current.status).toBe("needs-fresh-sign-in");
    expect(leave).not.toHaveBeenCalled();
  });

  it("reports any other error as a failure", async () => {
    const handoff = vi.fn();
    const { result } = renderHook(() => useDeleteAccount(fakeClient({ code: "OOPS" }), handoff, vi.fn()));

    await act(() => result.current.deleteAccount());

    expect(result.current.status).toBe("failed");
    expect(handoff).not.toHaveBeenCalled();
  });

  it("reports a network error as a failure", async () => {
    const client = { deleteUser: vi.fn().mockRejectedValue(new TypeError("fetch failed")) };
    const { result } = renderHook(() => useDeleteAccount(client, vi.fn(), vi.fn()));

    await act(() => result.current.deleteAccount());

    expect(result.current.status).toBe("failed");
  });

  it("is deleting while the request is in flight", async () => {
    let finish: (value: { error: null }) => void = () => {};
    const client = { deleteUser: vi.fn(() => new Promise<{ error: null }>((resolve) => (finish = resolve))) };
    const { result } = renderHook(() => useDeleteAccount(client, vi.fn(), vi.fn()));

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.deleteAccount();
    });
    expect(result.current.status).toBe("deleting");

    await act(async () => {
      finish({ error: null });
      await pending;
    });
  });
});
