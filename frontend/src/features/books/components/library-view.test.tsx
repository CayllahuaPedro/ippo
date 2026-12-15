import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Book } from "../types";
import { LibraryView } from "./library-view";

const book: Book = {
  id: "b1",
  title: "こころ",
  author: "夏目漱石",
  format: "epub",
  cover: null,
  chapterTitles: ["上", "中", "下"],
  chapterLengths: [10, 10, 10],
  addedAt: 0,
  lastOpenedAt: null,
  position: { chapter: 1, paragraph: 0 },
  progress: 0.34,
};

function renderView(props: Partial<Parameters<typeof LibraryView>[0]> = {}) {
  const handlers = { onImport: vi.fn(), onRemove: vi.fn() };
  render(<LibraryView status="ready" books={[]} importState={{ status: "idle" }} now={0} {...handlers} {...props} />);
  return handlers;
}

describe("LibraryView", () => {
  it("invites the first import when empty", () => {
    renderView();
    expect(screen.getByRole("heading", { name: "Your library is empty" })).toBeTruthy();
    expect(screen.getAllByText(/Import book/).length).toBeGreaterThan(0);
  });

  it("lists books with their progress and a link to read them", () => {
    renderView({ books: [book] });
    expect(screen.getByRole("link", { name: "こころ" }).getAttribute("href")).toBe("/reader/b1");
    expect(screen.getByText("夏目漱石")).toBeTruthy();
    expect(screen.getByText("34% read")).toBeTruthy();
    expect(screen.getByRole("listitem").textContent).toContain("Not opened yet · EPUB · 3 chapters");
  });

  it("imports the files picked in the file dialog", async () => {
    const { onImport } = renderView();
    const file = new File(["本文。"], "a.txt", { type: "text/plain" });
    await userEvent.upload(screen.getAllByLabelText("Import book")[0] as HTMLInputElement, file);
    expect(onImport).toHaveBeenCalledWith([file]);
  });

  it("imports files dropped on the page", () => {
    const { onImport } = renderView();
    const file = new File(["本文。"], "a.epub");
    fireEvent.drop(screen.getByTestId("library-drop-zone"), { dataTransfer: { files: [file], types: ["Files"] } });
    expect(onImport).toHaveBeenCalledWith([file]);
  });

  it("asks before removing a book", async () => {
    const { onRemove } = renderView({ books: [book] });
    await userEvent.click(screen.getByRole("button", { name: "Remove こころ" }));
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onRemove).toHaveBeenCalledWith("b1");
  });

  it("says which import failed and why", () => {
    renderView({ importState: { status: "failed", name: "a.pdf", message: "Ippo reads EPUB or TXT books" } });
    expect(screen.getByRole("status").textContent).toContain("Could not import a.pdf. Ippo reads EPUB or TXT books");
  });
});
