// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const env = {
  DATABASE_URL: "postgres://ippo:ippo@localhost:1/ippo",
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "https://ippo.example.com",
  WEB_ORIGIN: "https://ippo.example.com",
  EXTENSION_ORIGIN: "chrome-extension://abcdefghijklmnopabcdefghijklmnop",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("API route handler", () => {
  it("loads without an environment, so the build never needs secrets", async () => {
    await expect(import("./route")).resolves.toHaveProperty("GET");
  });

  it("serves the API under /api", async () => {
    Object.entries(env).forEach(([name, value]) => vi.stubEnv(name, value));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await import("./route");
    const res = await GET(new Request("https://ippo.example.com/api/health"));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "degraded", database: "unreachable" });
  });
});
