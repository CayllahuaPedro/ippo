"use client";

import { useLibrary } from "../hooks/use-library";
import { LibraryView } from "./library-view";

export function LibraryScreen() {
  const { status, books, importState, importFiles, remove } = useLibrary();

  return (
    <LibraryView
      status={status}
      books={books}
      importState={importState}
      now={Date.now()}
      onImport={(files) => void importFiles(files)}
      onRemove={(id) => void remove(id)}
    />
  );
}
