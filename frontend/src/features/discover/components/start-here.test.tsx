import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { laterResources, startHereSteps } from "../model/start-here";
import { StartHere } from "./start-here";

afterEach(cleanup);

const all = [...startHereSteps, ...laterResources];

function stepItems() {
  return Array.from(screen.getByRole("list", { name: "Steps" }).children);
}

function itemFor(url: string) {
  const link = links().find((candidate) => candidate.getAttribute("href") === url);
  const item = link?.closest("li");
  if (!item) throw new Error(`No item links to ${url}`);
  return item;
}

function imageSource(item: HTMLElement) {
  const src = item.querySelector("img")?.getAttribute("src");
  return src ? decodeURIComponent(src) : null;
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

  it("shows each resource's own preview image", () => {
    render(<StartHere />);
    for (const resource of all) {
      if (!resource.thumbnail) continue;
      expect(imageSource(itemFor(resource.url))).toContain(resource.thumbnail.src);
    }
  });

  it("shows the kind icon where a site publishes no preview", () => {
    render(<StartHere />);
    const item = itemFor("https://watanoc.com/tag/n5");
    expect(item.querySelector("img")).toBeNull();
    expect(item.querySelector("[data-thumbnail='fallback']")).not.toBeNull();
  });

  it("swaps a preview that fails to load for the kind icon", () => {
    render(<StartHere />);
    const item = itemFor(startHereSteps[0].url);
    const image = item.querySelector("img");
    if (!image) throw new Error("Expected a preview image");
    fireEvent.error(image);
    expect(item.querySelector("img")).toBeNull();
    expect(item.querySelector("[data-thumbnail='fallback']")).not.toBeNull();
  });
});
