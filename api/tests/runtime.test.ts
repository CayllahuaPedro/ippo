import { describe, expect, it, spyOn } from "bun:test";
import { createAppFromEnv } from "../src/runtime";

const env = {
  DATABASE_URL: "postgres://ippo:ippo@localhost:1/ippo",
  GOOGLE_CLIENT_ID: "test-client-id",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "https://ippo.example.com",
  WEB_ORIGIN: "https://ippo.example.com",
  EXTENSION_ORIGIN: "chrome-extension://abcdefghijklmnopabcdefghijklmnop",
};

describe("createAppFromEnv", () => {
  it("wires the app to the configured database", async () => {
    const logged = spyOn(console, "error").mockImplementation(() => {});
    const { app } = createAppFromEnv(env);
    const res = await app.request("/api/health");
    expect(res.status).toBe(503);
    logged.mockRestore();
  });

  it("lets the web origin read responses", async () => {
    const { app } = createAppFromEnv(env);
    const res = await app.request("/api/me", { headers: { origin: env.WEB_ORIGIN } });
    expect(res.headers.get("access-control-allow-origin")).toBe(env.WEB_ORIGIN);
  });

  it("refuses to start with an invalid environment", () => {
    expect(() => createAppFromEnv({ ...env, DATABASE_URL: "nope" })).toThrow(/DATABASE_URL/);
  });
});
