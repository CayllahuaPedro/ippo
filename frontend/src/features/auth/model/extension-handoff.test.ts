import { describe, expect, it, vi } from "vitest";
import { type ExtensionRuntime, handOffToExtension } from "./extension-handoff";

const ID = "ibeglecogkkpkmmgjmaoomcmajkoedgd";

function runtime(response: unknown, lastError?: { message: string }): ExtensionRuntime & { lastError?: unknown } {
  const fake: ExtensionRuntime & { lastError?: unknown } = {
    sendMessage: vi.fn((_id, _message, callback) => {
      fake.lastError = lastError;
      callback(response);
      fake.lastError = undefined;
    }),
  };
  return fake;
}

describe("handOffToExtension", () => {
  it("sends the message to the Ippo extension id and reports delivery", async () => {
    const fake = runtime({ ok: true });
    expect(await handOffToExtension(ID, { type: "ippo:session", token: "tok" }, fake)).toBe(true);
    expect(fake.sendMessage).toHaveBeenCalledWith(ID, { type: "ippo:session", token: "tok" }, expect.any(Function));
  });

  it("does nothing when the browser exposes no extension messaging", async () => {
    expect(await handOffToExtension(ID, { type: "ippo:signed-out" }, undefined)).toBe(false);
  });

  it("swallows the error when the extension is not installed", async () => {
    const fake = runtime(undefined, { message: "Could not establish connection." });
    expect(await handOffToExtension(ID, { type: "ippo:signed-out" }, fake)).toBe(false);
  });

  it("reports a refusal from the extension as not delivered", async () => {
    const fake = runtime({ ok: false, reason: "untrusted-origin" });
    expect(await handOffToExtension(ID, { type: "ippo:session", token: "tok" }, fake)).toBe(false);
  });

  it("survives a runtime that throws synchronously", async () => {
    const fake: ExtensionRuntime = {
      sendMessage: () => {
        throw new Error("Invalid extension id");
      },
    };
    expect(await handOffToExtension(ID, { type: "ippo:signed-out" }, fake)).toBe(false);
  });
});
