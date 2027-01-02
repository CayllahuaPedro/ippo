import { unstable_getResponseFromNextConfig as respond } from "next/experimental/testing/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../../next.config";
import { securityHeaders } from "./security-headers";

const PRODUCTION = {
  NODE_ENV: "production",
  CSP_ENFORCE: "true",
  NEXT_PUBLIC_API_URL: "https://ippo.test",
  NEXT_PUBLIC_TUTOR_API: "https://ippo.test/api",
  NEXT_PUBLIC_JP_ASSETS_URL: "https://assets.test/jp",
};

const header = (env: Record<string, string>, key: string) =>
  securityHeaders(env).find((each) => each.key === key)?.value;

function directive(env: Record<string, string>, name: string) {
  const all = header(env, "Content-Security-Policy")!.split("; ");
  return all.find((each) => each.startsWith(`${name} `))?.split(" ").slice(1);
}

afterEach(() => vi.unstubAllEnvs());

describe("security headers", () => {
  it.each(["/", "/es/privacy", "/reader/book-1", "/api/health", "/api/auth/get-session"])(
    "are sent with %s",
    async (path) => {
      const { headers } = await respond({ url: `https://ippo.test${path}`, nextConfig });

      expect(headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
      expect(headers.get("x-frame-options")).toBe("DENY");
      expect(headers.get("x-content-type-options")).toBe("nosniff");
      expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
      expect(headers.get("permissions-policy")).toContain("camera=()");
    },
  );

  it("only report what the whole policy would block, until it is enforced", () => {
    const reporting = { ...PRODUCTION, CSP_ENFORCE: "" };
    expect(header(reporting, "Content-Security-Policy")).not.toContain("script-src");
    expect(header(reporting, "Content-Security-Policy-Report-Only")).toBe(header(PRODUCTION, "Content-Security-Policy"));
    expect(header(PRODUCTION, "Content-Security-Policy-Report-Only")).toBeUndefined();
  });

  it("let scripts come only from the site and the captcha", () => {
    expect(directive(PRODUCTION, "script-src")).toEqual(["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com"]);
  });

  it("let the page call the origins it is configured with, once each", () => {
    expect(directive(PRODUCTION, "connect-src")).toEqual(["'self'", "https://ippo.test", "https://assets.test"]);
    expect(directive({ ...PRODUCTION, NEXT_PUBLIC_JP_ASSETS_URL: "/jp" }, "connect-src")).toEqual([
      "'self'",
      "https://ippo.test",
    ]);
  });
});
