"use client";

import { useFileDrop } from "../hooks/use-file-drop";
import { useLibrary } from "../hooks/use-library";
import { LibraryView } from "./library-view";

export function LibraryScreen() {
  const { status, books, importState, importFiles, remove } = useLibrary();
  const importing = importState.status === "importing";
  const dragging = useFileDrop((files) => {
    if (!importing) void importFiles(files);
  });

  return (
    <LibraryView
      status={status}
      books={books}
      importState={importState}
      dragging={dragging}
      now={Date.now()}
      onImport={(files) => void importFiles(files)}
      onRemove={(id) => void remove(id)}
    />
  );
}
