import { describe, expect, it, vi } from "vitest";
import { localTimeZone } from "./time-zone";

describe("localTimeZone", () => {
  it("reads the browser's IANA time zone", () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "America/Lima",
    } as Intl.ResolvedDateTimeFormatOptions);
    expect(localTimeZone()).toBe("America/Lima");
  });
});
