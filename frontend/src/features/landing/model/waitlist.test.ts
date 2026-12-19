import { describe, expect, it, vi } from "vitest";
import { WaitlistCaptchaError, WaitlistClosedError, joinWaitlist } from "./waitlist";

const BASE = "http://api.test";

function respond(status: number, body: unknown) {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
}

describe("joinWaitlist", () => {
  it("posts the email and locale to the API and resolves once stored", async () => {
    const fetch = respond(200, { status: "joined" });
    await expect(joinWaitlist("ana@mail.com", "es", { baseUrl: BASE, fetch })).resolves.toBeUndefined();
    const [input, init] = fetch.mock.calls[0];
    expect(String(input)).toBe(`${BASE}/api/waitlist`);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({ email: "ana@mail.com", locale: "es" });
  });

  it("sends the honeypot only when it was filled", async () => {
    const fetch = respond(200, { status: "joined" });
    await joinWaitlist("bot@spam.com", "en", { company: "Spam Inc", baseUrl: BASE, fetch });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
      email: "bot@spam.com",
      locale: "en",
      company: "Spam Inc",
    });
  });

  it("sends the captcha token", async () => {
    const fetch = respond(200, { status: "joined" });
    await joinWaitlist("ana@mail.com", "en", { captchaToken: "token", baseUrl: BASE, fetch });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
      email: "ana@mail.com",
      locale: "en",
      captchaToken: "token",
    });
  });

  it("rejects with WaitlistCaptchaError when the captcha fails", async () => {
    await expect(
      joinWaitlist("ana@mail.com", "en", { baseUrl: BASE, fetch: respond(403, { error: "captcha" }) }),
    ).rejects.toBeInstanceOf(WaitlistCaptchaError);
  });

  it("rejects with WaitlistClosedError while the waitlist is closed", async () => {
    await expect(
      joinWaitlist("ana@mail.com", "en", { baseUrl: BASE, fetch: respond(403, { error: "closed" }) }),
    ).rejects.toBeInstanceOf(WaitlistClosedError);
  });

  it("rejects with a plain error when the write fails", async () => {
    const result = joinWaitlist("ana@mail.com", "en", { baseUrl: BASE, fetch: respond(500, { error: "boom" }) });
    await expect(result).rejects.toThrow(/500/);
    await expect(result).rejects.not.toBeInstanceOf(WaitlistClosedError);
  });

  it("rejects when the API can't be reached", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("network down");
    });
    await expect(joinWaitlist("ana@mail.com", "en", { baseUrl: BASE, fetch })).rejects.toThrow("network down");
  });
});
