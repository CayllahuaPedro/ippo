import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { laterResources, startHereSteps } from "../model/start-here";
import { StartHere } from "./start-here";

afterEach(cleanup);

const all = [...startHereSteps, ...laterResources];

function stepItems() {
  return Array.from(screen.getByRole("list", { name: "Steps" }).children);
}

function links() {
  return screen.queryAllByRole("link");
}

describe("StartHere", () => {
  it("links out to every resource in a new tab", () => {
    render(<StartHere />);
    const hrefs = links().map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(all.map((resource) => resource.url));
    for (const link of links()) {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noreferrer");
    }
  });

  it("numbers the steps in order", () => {
    render(<StartHere />);
    const steps = stepItems();
    expect(steps).toHaveLength(6);
    expect(steps[0].textContent).toContain("1");
    expect(steps[5].textContent).toContain("Nihongo con Teppei");
  });

  it("shows the Japanese title in Japanese type", () => {
    render(<StartHere />);
    const title = screen.getByText("どっち？");
    expect(title.getAttribute("lang")).toBe("ja");
  });

  it("tags downloads and caveats", () => {
    render(<StartHere />);
    expect(screen.getAllByText("PDF + audio")).toHaveLength(3);
    expect(screen.getAllByText("PDF")).toHaveLength(3);
    expect(screen.getByText("Archived")).toBeTruthy();
    expect(screen.getByText("Partly paid")).toBeTruthy();
  });

  it("says that PDF books open outside Ippo", () => {
    render(<StartHere />);
    const books = all.filter((resource) => resource.kind === "book");
    expect(screen.getAllByText(/Ippo's reader opens EPUB and TXT/)).toHaveLength(books.length);
  });

  it("renders no percentages", () => {
    const { container } = render(<StartHere />);
    expect(container.textContent).not.toContain("%");
  });

  it("filters both groups by kind", () => {
    render(<StartHere />);
    fireEvent.click(screen.getByRole("radio", { name: "Audio" }));
    expect(links()).toHaveLength(2);
    expect(screen.getByText("Nothing of this kind here yet.")).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: "Article" }));
    expect(links().map((link) => link.getAttribute("href"))).toEqual([
      "https://watanoc.com/tag/n5",
      "https://yomujp.com/n5l/",
    ]);

    fireEvent.click(screen.getByRole("radio", { name: "All" }));
    expect(links()).toHaveLength(all.length);
  });

  it("keeps a step's number when others are filtered out", () => {
    render(<StartHere />);
    fireEvent.click(screen.getByRole("radio", { name: "Audio" }));
    const steps = stepItems();
    expect(steps[0].textContent).toMatch(/^5/);
  });
});
