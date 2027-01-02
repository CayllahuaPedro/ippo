import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { siteUrl } from "./site";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it("uses the configured address first", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://ippo.test");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "other.test");
    expect(siteUrl("/es").href).toBe("https://ippo.test/es");
  });

  it("uses Vercel's production domain when none is configured", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "ippo.test");
    expect(siteUrl("/es").href).toBe("https://ippo.test/es");
  });

  it("is localhost only outside Vercel", () => {
    expect(siteUrl().href).toBe("http://localhost:3000/");
  });
});
