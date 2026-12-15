import { describe, expect, expectTypeOf, it } from "vitest";
import { createApiClient } from "./api";

describe("createApiClient", () => {
  it("builds typed route URLs against the given base", () => {
    const client = createApiClient("http://localhost:3001");
    expect(client.health.$url().href).toBe("http://localhost:3001/api/health");
  });

  it("types the health response from the API's own routes", async () => {
    const response = await createApiClient("http://api.test", {
      fetch: async () => Response.json({ status: "ok", database: "ok" }),
    }).health.$get();
    const body = await response.json();
    expectTypeOf(body).toEqualTypeOf<
      | { readonly status: "ok"; readonly database: "ok" }
      | { readonly status: "degraded"; readonly database: "unreachable" }
    >();
    expect(body).toEqual({ status: "ok", database: "ok" });
  });
});
