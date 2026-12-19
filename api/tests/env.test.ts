import { describe, expect, it } from "bun:test";
import { parseEnv } from "../src/env";

const valid = {
  DATABASE_URL: "postgres://ippo:ippo@localhost:5432/ippo",
  GOOGLE_CLIENT_ID: "id.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "secret",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3001",
  WEB_ORIGIN: "http://localhost:3000",
  EXTENSION_ORIGIN: `chrome-extension://${"a".repeat(32)}`,
};

describe("parseEnv", () => {
  it("reads the database url and defaults the port", () => {
    expect(
      parseEnv({
        ...valid,
      }),
    ).toEqual({
      ...valid,
      PORT: 3001,
      WAITLIST_OPEN: false,
    });
  });

  it("turns PORT into a number", () => {
    expect(parseEnv({ ...valid, PORT: "8080" }).PORT).toBe(8080);
  });

  it("refuses to start without a database url, naming the variable", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a short auth secret", () => {
    expect(() => parseEnv({ ...valid, BETTER_AUTH_SECRET: "short" })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });

  it("accepts an auth secret longer than 32 characters", () => {
    expect(
      parseEnv({ ...valid, BETTER_AUTH_SECRET: "a".repeat(44) })
        .BETTER_AUTH_SECRET,
    ).toHaveLength(44);
  });
  it("rejects an extension origin that is not a chrome extension", () => {
    expect(() =>
      parseEnv({ ...valid, EXTENSION_ORIGIN: "https://evil.com" }),
    ).toThrow(/EXTENSION_ORIGIN/);
  });
  it("rejects an invalid chrome extension", async () => {
    expect(() =>
      parseEnv({
        ...valid,
        EXTENSION_ORIGIN: "chrome-extension://" + "a".repeat(32),
      }),
    );
  });

  it("opens the waitlist only for the exact string true", () => {
    const captcha = { TURNSTILE_SECRET_KEY: "turnstile-secret" };
    expect(parseEnv({ ...valid, ...captcha, WAITLIST_OPEN: "true" }).WAITLIST_OPEN).toBe(true);
    for (const value of [undefined, "", "false", "1", "TRUE", "yes"]) {
      expect(parseEnv({ ...valid, WAITLIST_OPEN: value }).WAITLIST_OPEN).toBe(false);
    }
  });

  it("refuses to open the waitlist without a Turnstile secret", () => {
    expect(() => parseEnv({ ...valid, WAITLIST_OPEN: "true" })).toThrow(/TURNSTILE_SECRET_KEY/);
  });
});
