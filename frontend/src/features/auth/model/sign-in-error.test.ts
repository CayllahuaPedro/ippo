import { describe, expect, it } from "vitest";
import { signInErrorMessage } from "./sign-in-error";

describe("signInErrorMessage", () => {
  it("says nothing when there is no error", () => {
    expect(signInErrorMessage(undefined)).toBeNull();
  });

  it("names a sign-in cancelled on Google", () => {
    expect(signInErrorMessage("access_denied")).toMatch(/cancelled/i);
  });

  it("falls back to a retry message for any other code", () => {
    expect(signInErrorMessage("state_mismatch")).toMatch(/try again/i);
  });
});
