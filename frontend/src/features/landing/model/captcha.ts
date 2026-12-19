/** Cloudflare's always-passing test key when unset; the API's real secret rejects its tokens. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "1x00000000000000000000AA";
