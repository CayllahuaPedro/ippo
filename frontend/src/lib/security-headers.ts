import { API_URL } from "./api";

type Header = { key: string; value: string };
type Env = Record<string, string | undefined>;

const TURNSTILE = "https://challenges.cloudflare.com";
const GOOGLE_AVATARS = "https://*.googleusercontent.com";

/** Other origins the browser calls. A path, such as /jp, is this same site. */
function calledOrigins(env: Env): string[] {
  const urls = [env.NEXT_PUBLIC_API_URL ?? API_URL, env.NEXT_PUBLIC_TUTOR_API, env.NEXT_PUBLIC_JP_ASSETS_URL];
  return [...new Set(urls.filter((url) => url?.startsWith("http")).map((url) => new URL(url!).origin))];
}

const policy = (directives: Record<string, string[]>) =>
  Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(" "))
    .join("; ");

/** Nothing on the site depends on these, so they are always enforced. */
const ALWAYS = {
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  "object-src": ["'none'"],
};

function fullPolicy(env: Env): string {
  return policy({
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      // Next puts each page's data in inline scripts, and the theme is set by one before the first
      // paint. Allowing them one by one takes a nonce, which would stop every page from being static.
      "'unsafe-inline'",
      TURNSTILE,
      // React's development build and hot reload evaluate code. Production does not.
      ...(env.NODE_ENV === "development" ? ["'unsafe-eval'"] : []),
    ],
    // React's `style` props and Radix set inline styles.
    "style-src": ["'self'", "'unsafe-inline'"],
    // blob: is the cover of an imported book.
    "img-src": ["'self'", "blob:", GOOGLE_AVATARS],
    "connect-src": ["'self'", ...calledOrigins(env)],
    "frame-src": [TURNSTILE],
    ...ALWAYS,
  });
}

/** The whole policy only reports to the console until CSP_ENFORCE is "true" at build time. */
export function securityHeaders(env: Env): Header[] {
  const full = fullPolicy(env);
  const csp: Header[] =
    env.CSP_ENFORCE === "true"
      ? [{ key: "Content-Security-Policy", value: full }]
      : [
          { key: "Content-Security-Policy", value: policy(ALWAYS) },
          { key: "Content-Security-Policy-Report-Only", value: full },
        ];

  return [
    ...csp,
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()" },
  ];
}
