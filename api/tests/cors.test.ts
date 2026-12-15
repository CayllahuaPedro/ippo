import { describe, expect, it } from "bun:test";
import { createTestEnvironment } from "./support";

const WEB = "http://localhost:3000";
const EXTENSION = "chrome-extension://abcdefghijklmnop";

describe("CORS", () => {
  it.each([WEB, EXTENSION])("lets %s read responses, with credentials", async (origin) => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/health", { headers: { origin } });
    expect(res.headers.get("access-control-allow-origin")).toBe(origin);
    expect(res.headers.get("access-control-allow-credentials")).toBe("true");
  });

  it("does not let any other origin read responses", async () => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/health", { headers: { origin: "https://evil.com" } });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("allows the extension's bearer header on preflight", async () => {
    const { app } = await createTestEnvironment();
    const res = await app.request("/api/me", {
      method: "OPTIONS",
      headers: {
        origin: EXTENSION,
        "access-control-request-method": "GET",
        "access-control-request-headers": "authorization",
      },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe(EXTENSION);
    expect(res.headers.get("access-control-allow-headers")?.toLowerCase()).toContain("authorization");
  });
});