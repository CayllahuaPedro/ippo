import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AccountClient, SessionUser } from "../types";
import { useAccount } from "./use-account";

const ana: SessionUser = { name: "Ana", email: "ana@example.com" };

function fakeClient(session: { user: SessionUser; session: { token: string } } | null, isPending = false) {
  return {
    useSession: vi.fn(() => ({ data: session, isPending })),
    signOut: vi.fn().mockResolvedValue({}),
  } satisfies AccountClient;
}

const signedIn = (token = "tok-1") => ({ user: ana, session: { token } });

describe("useAccount", () => {
  it("is loading while the session is pending", () => {
    const { result } = renderHook(() => useAccount(fakeClient(null, true), vi.fn()));
    expect(result.current.status).toBe("loading");
    expect(result.current.account).toBeNull();
  });

  it("is signed out when there is no session", () => {
    const { result } = renderHook(() => useAccount(fakeClient(null), vi.fn()));
    expect(result.current.status).toBe("signed-out");
  });

  it("exposes the signed-in account with a missing picture as null", () => {
    const { result } = renderHook(() => useAccount(fakeClient(signedIn()), vi.fn()));
    expect(result.current.status).toBe("signed-in");
    expect(result.current.account).toEqual({ name: "Ana", email: "ana@example.com", image: null });
  });

  it("hands the session token to the extension once per token", () => {
    const handoff = vi.fn().mockResolvedValue(true);
    const client = fakeClient(signedIn("tok-1"));
    const { rerender } = renderHook(() => useAccount(client, handoff));
    rerender();
    expect(handoff).toHaveBeenCalledTimes(1);
    expect(handoff).toHaveBeenCalledWith({ type: "ippo:session", token: "tok-1" });

    client.useSession.mockReturnValue({ data: signedIn("tok-2"), isPending: false });
    rerender();
    expect(handoff).toHaveBeenLastCalledWith({ type: "ippo:session", token: "tok-2" });
    expect(handoff).toHaveBeenCalledTimes(2);
  });

  it("does not hand anything over without a session", () => {
    const handoff = vi.fn();
    renderHook(() => useAccount(fakeClient(null), handoff));
    expect(handoff).not.toHaveBeenCalled();
  });

  it("signs out, tells the extension to forget the token and reports progress", async () => {
    let finish: () => void = () => {};
    const handoff = vi.fn().mockResolvedValue(true);
    const client = fakeClient(signedIn());
    client.signOut.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const { result } = renderHook(() => useAccount(client, handoff));

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.signOut();
    });
    expect(result.current.signingOut).toBe(true);

    await act(async () => {
      finish();
      await pending;
    });
    expect(client.signOut).toHaveBeenCalledTimes(1);
    expect(handoff).toHaveBeenLastCalledWith({ type: "ippo:signed-out" });
    expect(result.current.signingOut).toBe(false);
  });
});
