export type VerifyCaptcha = (token: string, ip: string) => Promise<boolean>;

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Asks Cloudflare whether a Turnstile token is genuine. Any failure to get a
 * clear yes, a timeout included, counts as a no: the waitlist fails closed.
 */
export const turnstileVerifier =
  (secret: string, fetch: typeof globalThis.fetch = globalThis.fetch): VerifyCaptcha =>
  async (token, ip) => {
    try {
      const response = await fetch(SITEVERIFY_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ secret, response: token, ...(ip !== "unknown" && { remoteip: ip }) }),
        signal: AbortSignal.timeout(5_000),
      });
      if (!response.ok) return false;
      const result = (await response.json()) as { success?: unknown };
      return result.success === true;
    } catch {
      return false;
    }
  };
