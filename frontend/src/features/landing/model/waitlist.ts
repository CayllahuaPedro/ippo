import { API_URL, createApiClient } from "@/lib/api";
import type { Locale } from "../types";

export class WaitlistClosedError extends Error {
  constructor() {
    super("The waitlist is not open yet");
    this.name = "WaitlistClosedError";
  }
}

const CLOSED = 403;

/**
 * Resolves only once the API confirms the sign-up was stored. The API is
 * closed unless WAITLIST_OPEN=true on the server, and then this rejects with
 * WaitlistClosedError; any other failure rejects with a plain Error.
 */
export type JoinOptions = {
  /** The honeypot field's value. People leave it empty; the API ignores filled ones. */
  company?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
};

export async function joinWaitlist(
  email: string,
  locale: Locale,
  { company, baseUrl = API_URL, fetch }: JoinOptions = {},
): Promise<void> {
  const api = createApiClient(baseUrl, fetch ? { fetch } : undefined);
  const response = await api.waitlist.$post({
    json: { email, locale, ...(company && { company }) },
  });
  if ((response.status as number) === CLOSED) throw new WaitlistClosedError();
  if (!response.ok) throw new Error(`Waitlist sign-up failed with ${response.status}`);
}
