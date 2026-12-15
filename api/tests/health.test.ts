import { describe, expect, it } from "bun:test";
import { createTestEnvironment } from "./support";

describe("GET /api/health", () => {
  it("reports ok when the database answers", async () => {
    const app = (await createTestEnvironment()).app;
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", database: "ok" });
  });
  it("reports 503 when the database is unreachable", async () => {
    const app = (
      await createTestEnvironment({ checkDatabase: async () => false })
    ).app;
    const res = await app.request("/api/health");
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({
      status: "degraded",
      database: "unreachable",
    });
  });
});
