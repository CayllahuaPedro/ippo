import { describe, expect, it } from "bun:test";
import { studyDayStart, timeZoneOr } from "../src/study-day";

describe("studyDayStart", () => {
  it.each([
    ["after 04:00 in UTC", "2026-12-14T10:00:00Z", "UTC", "2026-12-14T04:00:00.000Z"],
    ["before 04:00 in UTC", "2026-12-14T03:59:00Z", "UTC", "2026-12-13T04:00:00.000Z"],
    ["at 05:00 in Lima", "2026-12-14T10:00:00Z", "America/Lima", "2026-12-14T09:00:00.000Z"],
    ["at 03:00 in Lima", "2026-12-14T08:00:00Z", "America/Lima", "2026-12-13T09:00:00.000Z"],
    ["in the evening in Tokyo", "2026-12-14T10:00:00Z", "Asia/Tokyo", "2026-12-13T19:00:00.000Z"],
    ["on the morning clocks spring forward in New York", "2026-03-08T12:00:00Z", "America/New_York", "2026-03-08T08:00:00.000Z"],
  ])("starts the day at 04:00 local time %s", (_, at, timeZone, start) => {
    expect(studyDayStart(new Date(at), timeZone).toISOString()).toBe(start);
  });
});

describe("timeZoneOr", () => {
  it("keeps a real IANA time zone", () => {
    expect(timeZoneOr("America/Lima")).toBe("America/Lima");
  });

  it.each([["a missing zone", undefined], ["an unknown zone", "Mars/Olympus"], ["garbage", "'; drop"]])(
    "falls back to UTC for %s",
    (_, zone) => {
      expect(timeZoneOr(zone)).toBe("UTC");
    },
  );
});
