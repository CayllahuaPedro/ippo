import { act, renderHook, waitFor } from "@testing-library/react";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../model/library-store";
import { useLibrary } from "./use-library";

const freshLibrary = () => {
  const library = openLibrary({ factory: new IDBFactory() });
  return () => library;
};

const txt = (name: string, text: string) => new File([text], name, { type: "text/plain" });

describe("useLibrary", () => {
  it("loads an empty library", async () => {
    const open = freshLibrary();
    const { result } = renderHook(() => useLibrary(open));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.books).toEqual([]);
  });

  it("imports a book and lists it", async () => {
    const open = freshLibrary();
    const { result } = renderHook(() => useLibrary(open));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(() => result.current.importFiles([txt("猫.txt", "吾輩は猫である。")]));
    expect(result.current.books.map((b) => b.title)).toEqual(["猫"]);
    expect(result.current.importState).toEqual({ status: "idle" });
  });

  it("reports a file it cannot read", async () => {
    const open = freshLibrary();
    const { result } = renderHook(() => useLibrary(open));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(() => result.current.importFiles([new File(["%PDF"], "a.pdf", { type: "application/pdf" })]));
    expect(result.current.importState).toEqual({ status: "failed", name: "a.pdf", message: "Ippo reads EPUB or TXT books" });
  });

  it("deletes a book", async () => {
    const open = freshLibrary();
    const { result } = renderHook(() => useLibrary(open));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    await act(() => result.current.importFiles([txt("a.txt", "本文。")]));
    expect(result.current.importState).toEqual({ status: "idle" });
    await act(() => result.current.remove(result.current.books[0].id));
    expect(result.current.books).toEqual([]);
  });
});
