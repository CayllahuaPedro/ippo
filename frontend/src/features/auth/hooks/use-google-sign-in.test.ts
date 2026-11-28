import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SignInClient } from "../types";
import { useGoogleSignIn } from "./use-google-sign-in";

const ORIGIN = "http://localhost:3000";

function fakeClient(social: SignInClient["signIn"]["social"]) {
  return { signIn: { social } } satisfies SignInClient;
}

describe("useGoogleSignIn", () => {
  it("asks for Google with absolute return addresses on the web origin", async () => {
    const social = vi.fn().mockResolvedValue({ error: null });
    const { result } = renderHook(() => useGoogleSignIn(fakeClient(social), ORIGIN));

    await act(() => result.current.start());

    expect(social).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "http://localhost:3000/reader",
      errorCallbackURL: "http://localhost:3000/sign-in",
    });
    expect(result.current.status).toBe("redirecting");
  });

  it("fails when the server answers with an error", async () => {
    const social = vi.fn().mockResolvedValue({ error: { status: 500 } });
    const { result } = renderHook(() => useGoogleSignIn(fakeClient(social), ORIGIN));
    await act(() => result.current.start());
    expect(result.current.status).toBe("failed");
  });

  it("fails when the server cannot be reached", async () => {
    const social = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() => useGoogleSignIn(fakeClient(social), ORIGIN));
    await act(() => result.current.start());
    expect(result.current.status).toBe("failed");
  });

  it("ignores a second click while the first one is redirecting", async () => {
    const social = vi.fn().mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useGoogleSignIn(fakeClient(social), ORIGIN));
    act(() => {
      void result.current.start();
      void result.current.start();
    });
    expect(social).toHaveBeenCalledTimes(1);
  });

  it("allows a retry after a failure", async () => {
    const social = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue({ error: null });
    const { result } = renderHook(() => useGoogleSignIn(fakeClient(social), ORIGIN));
    await act(() => result.current.start());
    await act(() => result.current.start());
    expect(social).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("redirecting");
  });
});
