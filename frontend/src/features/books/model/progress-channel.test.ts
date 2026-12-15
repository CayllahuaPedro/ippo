import { describe, expect, it, vi } from "vitest";
import { createChannel } from "./progress-channel";

describe("createChannel", () => {
  it("holds the latest value and tells subscribers when it changes", () => {
    const channel = createChannel(0);
    const listener = vi.fn();
    channel.subscribe(listener);
    channel.set(1);
    expect(channel.get()).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("stops telling a subscriber once it unsubscribes", () => {
    const channel = createChannel("a");
    const listener = vi.fn();
    const unsubscribe = channel.subscribe(listener);
    unsubscribe();
    channel.set("b");
    expect(listener).not.toHaveBeenCalled();
  });
});
