import { describe, expect, it } from "vitest";
import { dueLabel } from "./due-label";

const now = new Date("2026-12-14T10:00:00Z");

describe("dueLabel", () => {
  it("calls a card that was never studied new, whatever its due date", () => {
    expect(dueLabel({ state: "new", due: "2026-12-01T10:00:00Z" }, now)).toBe("New");
  });

  it("calls an overdue card due now", () => {
    expect(dueLabel({ state: "review", due: "2026-12-01T10:00:00Z" }, now)).toBe("Now");
  });

  it("says how long until a later card is due", () => {
    expect(dueLabel({ state: "review", due: "2026-12-17T10:00:00Z" }, now)).toBe("in 3 days");
  });
});
