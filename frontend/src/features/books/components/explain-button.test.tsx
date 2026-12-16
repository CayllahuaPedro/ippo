import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const tutor = vi.hoisted(() => ({ tutorAvailable: true }));
vi.mock("@/features/tutor", () => tutor);

const { ExplainButton } = await import("./explain-button");

beforeEach(() => {
  tutor.tutorAvailable = true;
});

describe("ExplainButton", () => {
  it("asks the tutor to explain the sentence", async () => {
    const onExplain = vi.fn();
    render(<ExplainButton onExplain={onExplain} />);

    await userEvent.click(screen.getByRole("button", { name: "Explain this sentence" }));

    expect(onExplain).toHaveBeenCalledOnce();
  });

  it("is left out when there is no tutor to ask", () => {
    tutor.tutorAvailable = false;
    render(<ExplainButton onExplain={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Explain this sentence" })).toBeNull();
  });
});
