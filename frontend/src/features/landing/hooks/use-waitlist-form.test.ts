import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WaitlistCaptchaError, WaitlistClosedError } from "../model/waitlist";
import { useWaitlistForm } from "./use-waitlist-form";

type Join = (email: string, locale: "en" | "es", options?: { company?: string; captchaToken?: string }) => Promise<void>;

function setup(join: Join, { captchaToken = "token" } = {}) {
  const hook = renderHook(() => useWaitlistForm("es", join));
  if (captchaToken) act(() => hook.result.current.setCaptchaToken(captchaToken));
  return hook;
}

describe("useWaitlistForm", () => {
  it("flags an invalid email without joining", async () => {
    const join = vi.fn().mockResolvedValue(undefined);
    const { result } = setup(join);
    act(() => result.current.setEmail("nope"));
    await act(() => result.current.submit());
    expect(result.current.status).toBe("invalid");
    expect(join).not.toHaveBeenCalled();
  });

  it("joins with the normalized email and locale", async () => {
    const join = vi.fn().mockResolvedValue(undefined);
    const { result } = setup(join);
    act(() => result.current.setEmail(" Ana@Mail.com "));
    await act(() => result.current.submit());
    expect(join).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith("ana@mail.com", "es", { captchaToken: "token" });
    expect(result.current.status).toBe("done");
  });

  it("asks to wait for the captcha before it has a token", async () => {
    const join = vi.fn().mockResolvedValue(undefined);
    const { result } = setup(join, { captchaToken: "" });
    act(() => result.current.setEmail("ana@mail.com"));
    await act(() => result.current.submit());
    expect(result.current.status).toBe("captcha");
    expect(join).not.toHaveBeenCalled();
  });

  it("reports captcha when the API rejects the token", async () => {
    const join = vi.fn().mockRejectedValue(new WaitlistCaptchaError());
    const { result } = setup(join);
    act(() => result.current.setEmail("ana@mail.com"));
    await act(() => result.current.submit());
    expect(result.current.status).toBe("captcha");
  });

  it("spends the token on each attempt and asks the widget for a new one", async () => {
    const join = vi.fn().mockRejectedValue(new Error("boom"));
    const { result } = setup(join);
    const round = result.current.captchaRound;
    act(() => result.current.setEmail("ana@mail.com"));
    await act(() => result.current.submit());
    expect(result.current.captchaRound).toBe(round + 1);
    await act(() => result.current.submit());
    expect(join).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("captcha");
  });

  it("passes a filled honeypot along so the API can drop it", async () => {
    const join = vi.fn().mockResolvedValue(undefined);
    const { result } = setup(join);
    act(() => {
      result.current.setEmail("bot@spam.com");
      result.current.setCompany("Spam Inc");
    });
    await act(() => result.current.submit());
    expect(join).toHaveBeenCalledWith("bot@spam.com", "es", { captchaToken: "token", company: "Spam Inc" });
  });

  it("reports closed when the waitlist is closed", async () => {
    const join = vi.fn().mockRejectedValue(new WaitlistClosedError());
    const { result } = setup(join);
    act(() => result.current.setEmail("ana@mail.com"));
    await act(() => result.current.submit());
    expect(result.current.status).toBe("closed");
  });

  it("reports error for any other failure", async () => {
    const join = vi.fn().mockRejectedValue(new Error("boom"));
    const { result } = setup(join);
    act(() => result.current.setEmail("ana@mail.com"));
    await act(() => result.current.submit());
    expect(result.current.status).toBe("error");
  });

  it("ignores a second submit while submitting", async () => {
    const join = vi.fn().mockReturnValue(new Promise<void>(() => {}));
    const { result } = setup(join);
    act(() => result.current.setEmail("ana@mail.com"));
    await act(async () => {
      void result.current.submit();
      void result.current.submit();
    });
    expect(join).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("submitting");
  });
});
