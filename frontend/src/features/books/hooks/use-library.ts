import { useCallback, useEffect, useState } from "react";
import { parseBookFile } from "../model/import-book";
import { type Library, sharedLibrary } from "../model/library-store";
import type { Book } from "../types";

export type LibraryStatus = "loading" | "ready" | "failed";

export type ImportState =
  | { status: "idle" }
  | { status: "importing"; name: string }
  | { status: "failed"; name: string; message: string };

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong reading this file";

export function useLibrary(open: () => Promise<Library> = sharedLibrary) {
  const [status, setStatus] = useState<LibraryStatus>("loading");
  const [books, setBooks] = useState<Book[]>([]);
  const [importState, setImportState] = useState<ImportState>({ status: "idle" });

  const refresh = useCallback(async () => {
    setBooks(await (await open()).list());
  }, [open]);

  useEffect(() => {
    let live = true;
    refresh().then(
      () => live && setStatus("ready"),
      (error: unknown) => {
        console.error("[ippo] could not open the library", error);
        if (live) setStatus("failed");
      },
    );
    return () => {
      live = false;
    };
  }, [refresh]);

  const importFiles = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        setImportState({ status: "importing", name: file.name });
        try {
          const parsed = await parseBookFile(file);
          await (await open()).add(parsed, await file.arrayBuffer());
          await refresh();
        } catch (error) {
          setImportState({ status: "failed", name: file.name, message: messageOf(error) });
          return;
        }
      }
      setImportState({ status: "idle" });
    },
    [open, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await (await open()).remove(id);
      await refresh();
    },
    [open, refresh],
  );

  return { status, books, importState, importFiles, remove };
}

export type LibraryState = ReturnType<typeof useLibrary>;
