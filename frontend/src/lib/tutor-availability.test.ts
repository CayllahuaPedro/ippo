import { describe, expect, it } from "vitest";
import { isTutorAvailable } from "./tutor-availability";

describe("isTutorAvailable", () => {
  it("offers the tutor in production once its service is configured", () => {
    expect(isTutorAvailable("https://tutor.example.com", "production")).toBe(true);
  });

  it("hides the tutor in production without its service", () => {
    expect(isTutorAvailable(undefined, "production")).toBe(false);
    expect(isTutorAvailable("", "production")).toBe(false);
  });

  it("keeps the canned tutor in development", () => {
    expect(isTutorAvailable(undefined, "development")).toBe(true);
  });
});
