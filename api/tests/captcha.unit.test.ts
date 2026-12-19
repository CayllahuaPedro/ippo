import { describe, expect, it } from "bun:test";
import { turnstileVerifier } from "../src/captcha";

const answering = (status: number, body: unknown) => {
  const requests: Request[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push(new Request(input, init));
    return new Response(JSON.stringify(body), { status });
  }) as typeof globalThis.fetch;
  return { fetch, requests };
};

describe("turnstileVerifier", () => {
  it("sends the secret, the token and the client IP to Cloudflare", async () => {
    const { fetch, requests } = answering(200, { success: true });
    expect(await turnstileVerifier("secret", fetch)("token", "203.0.113.7")).toBe(true);
    expect(requests[0].url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(await requests[0].json()).toEqual({
      secret: "secret",
      response: "token",
      remoteip: "203.0.113.7",
    });
  });

  it("leaves out an unknown IP", async () => {
    const { fetch, requests } = answering(200, { success: true });
    await turnstileVerifier("secret", fetch)("token", "unknown");
    expect(await requests[0].json()).toEqual({ secret: "secret", response: "token" });
  });

  it("says no when Cloudflare rejects the token", async () => {
    const { fetch } = answering(200, { success: false, "error-codes": ["invalid-input-response"] });
    expect(await turnstileVerifier("secret", fetch)("token", "203.0.113.7")).toBe(false);
  });

  it("says no when Cloudflare answers with an error status", async () => {
    const { fetch } = answering(500, { success: true });
    expect(await turnstileVerifier("secret", fetch)("token", "203.0.113.7")).toBe(false);
  });

  it("says no when Cloudflare can't be reached", async () => {
    const fetch = (async () => {
      throw new TypeError("network down");
    }) as unknown as typeof globalThis.fetch;
    expect(await turnstileVerifier("secret", fetch)("token", "203.0.113.7")).toBe(false);
  });
});
