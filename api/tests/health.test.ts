import { describe, expect, it } from "bun:test";
import { createApp } from "../src/app";

describe("GET /health", () => {
  it("reports ok when the database answers", async () => {
    const app = createApp({ checkDatabase: async () => true });
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", database: "ok" });
  });
  it("reports 503 when the database is unreachable", async () => {
    const app = createApp({ checkDatabase: async () => false });
    const res = await app.request("/health");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ status: "degraded", database: "unreachable" });
  });
});
