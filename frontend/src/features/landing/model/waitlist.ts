import { API_URL, createApiClient } from "@/lib/api";
import type { Locale } from "../types";

export class WaitlistClosedError extends Error {
  constructor() {
    super("The waitlist is not open yet");
    this.name = "WaitlistClosedError";
  }
}

export class WaitlistCaptchaError extends Error {
  constructor() {
    super("The captcha didn't pass");
    this.name = "WaitlistCaptchaError";
  }
}

const FORBIDDEN = 403;

/**
 * Resolves only once the API confirms the sign-up was stored. The API is
 * closed unless WAITLIST_OPEN=true on the server, and then this rejects with
 * WaitlistClosedError. A missing or failed captcha rejects with
 * WaitlistCaptchaError; any other failure rejects with a plain Error.
 */
export type JoinOptions = {
  /** The honeypot field's value. People leave it empty; the API ignores filled ones. */
  company?: string;
  /** The Turnstile widget's token, good for one attempt. */
  captchaToken?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
};

export async function joinWaitlist(
  email: string,
  locale: Locale,
  { company, captchaToken, baseUrl = API_URL, fetch }: JoinOptions = {},
): Promise<void> {
  const api = createApiClient(baseUrl, fetch ? { fetch } : undefined);
  const response = await api.waitlist.$post({
    json: { email, locale, ...(company && { company }), ...(captchaToken && { captchaToken }) },
  });
  if ((response.status as number) === FORBIDDEN) {
    const { error } = (await response.json()) as { error?: string };
    throw error === "captcha" ? new WaitlistCaptchaError() : new WaitlistClosedError();
  }
  if (!response.ok) throw new Error(`Waitlist sign-up failed with ${response.status}`);
}
