import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GeneratedCover } from "./generated-cover";

describe("GeneratedCover", () => {
  it("sets a Japanese title and its author on the cover", () => {
    const { container } = render(<GeneratedCover title="羅生門" author="芥川龍之介" />);
    expect(container.textContent).toContain("羅生門");
    expect(container.textContent).toContain("芥川龍之介");
  });

  it("draws the same cover for the same book", () => {
    const first = render(<GeneratedCover title="羅生門" author={null} />).container.innerHTML;
    const second = render(<GeneratedCover title="羅生門" author={null} />).container.innerHTML;
    expect(first).toBe(second);
  });
});
