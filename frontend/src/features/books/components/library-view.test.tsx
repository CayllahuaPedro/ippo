import { render, screen, within } from "@testing-library/react";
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

const opened: Book = { ...book, id: "b2", title: "坊っちゃん", lastOpenedAt: 1_000 };

const visible = { ignore: "[aria-hidden] *, script, style" };

function renderView(props: Partial<Parameters<typeof LibraryView>[0]> = {}) {
  const handlers = { onImport: vi.fn(), onRemove: vi.fn() };
  render(
    <LibraryView
      status="ready"
      books={[]}
      importState={{ status: "idle" }}
      dragging={false}
      now={2_000}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe("LibraryView", () => {
  it("invites the first import when empty, pointing at Aozora Bunko", () => {
    renderView();
    expect(screen.getByRole("heading", { name: "Your library is empty" })).toBeTruthy();
    expect(screen.getByText(/Aozora Bunko/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Continue reading" })).toBeNull();
  });

  it("offers the last book opened to continue", () => {
    renderView({ books: [book, opened] });
    const hero = screen.getByRole("region", { name: "Continue reading" });
    expect(within(hero).getByText("坊っちゃん", visible)).toBeTruthy();
    expect(within(hero).getByRole("link", { name: "Continue" }).getAttribute("href")).toBe("/reader/b2");
    expect(within(hero).getByText("34%")).toBeTruthy();
  });

  it("shelves every book as a cover with its title, author and state", () => {
    renderView({ books: [book, opened] });
    const shelf = screen.getByRole("region", { name: "Your library" });
    expect(within(shelf).getByRole("link", { name: "こころ" }).getAttribute("href")).toBe("/reader/b1");
    expect(within(shelf).getAllByText("夏目漱石", visible)).toHaveLength(2);
    expect(within(shelf).getByText("New")).toBeTruthy();
    expect(within(shelf).getByText("34%")).toBeTruthy();
  });

  it("imports the files picked in the file dialog", async () => {
    const { onImport } = renderView();
    const file = new File(["本文。"], "a.txt", { type: "text/plain" });
    await userEvent.upload(screen.getAllByLabelText("Import book")[0] as HTMLInputElement, file);
    expect(onImport).toHaveBeenCalledWith([file]);
  });

  it("covers the page with a drop target while a file is dragged over it", () => {
    renderView({ books: [book], dragging: true });
    expect(screen.getByText("Drop to add to your library")).toBeTruthy();
  });

  it("deletes a book from its menu only after confirming", async () => {
    const { onRemove } = renderView({ books: [book] });
    await userEvent.click(screen.getByRole("button", { name: "More for こころ" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete from this device" }));
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onRemove).toHaveBeenCalledWith("b1");
  });

  it("keeps the book when the delete is cancelled", async () => {
    const { onRemove } = renderView({ books: [book] });
    await userEvent.click(screen.getByRole("button", { name: "More for こころ" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete from this device" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("says which import failed and why", () => {
    renderView({ importState: { status: "failed", name: "a.pdf", message: "Ippo reads EPUB or TXT books" } });
    expect(screen.getByRole("status").textContent).toContain(
      "Could not import a.pdf. Ippo reads EPUB or TXT books",
    );
  });
});
