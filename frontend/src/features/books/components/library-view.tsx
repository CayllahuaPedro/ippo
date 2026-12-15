import { useState } from "react";
import { cn } from "@/lib/cn";
import type { ImportState, LibraryStatus } from "../hooks/use-library";
import type { Book } from "../types";
import { BookRow } from "./book-row";
import { ImportButton } from "./import-button";

type LibraryViewProps = {
  status: LibraryStatus;
  books: Book[];
  importState: ImportState;
  now: number;
  onImport: (files: File[]) => void;
  onRemove: (id: string) => void;
};

const hasFiles = (event: React.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

export function LibraryView({ status, books, importState, now, onImport, onRemove }: LibraryViewProps) {
  const [dragging, setDragging] = useState(false);
  const importing = importState.status === "importing";
  const empty = status === "ready" && books.length === 0;

  return (
    <div
      data-testid="library-drop-zone"
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length > 0 && !importing) onImport(files);
      }}
      className="relative mx-auto flex w-full max-w-[960px] flex-1 flex-col gap-10 px-4 pt-8 pb-28 sm:px-8 lg:px-12 lg:pt-12 lg:pb-16"
    >
      <header className="flex flex-col gap-5 border-b border-hairline pb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
        <div className="min-w-0">
          <h1 className="text-[32px] leading-tight font-medium tracking-[-0.01em] sm:text-[40px]">Library</h1>
          <p className="mt-3 max-w-[56ch] text-[16px] text-muted">
            EPUB and plain-text books, read with furigana and a dictionary on every word. Files stay in this
            browser; nothing is uploaded.
          </p>
        </div>
        {empty ? null : <ImportButton onImport={onImport} disabled={importing} />}
      </header>

      <p role="status" aria-live="polite" className={cn("text-[15px] empty:hidden", importState.status === "idle" && "sr-only")}>
        {importState.status === "importing" ? (
          <span className="text-muted">
            Importing <span lang="ja" className="font-jp text-ink">{importState.name}</span>…
          </span>
        ) : null}
        {importState.status === "failed" ? (
          <>
            Could not import <span className="font-medium">{importState.name}</span>.{" "}
            <span className="text-muted">{importState.message}</span>
          </>
        ) : null}
      </p>

      {status === "loading" ? <p className="text-[15px] text-muted">Opening your library…</p> : null}
      {status === "failed" ? (
        <p className="text-[15px] text-muted">
          This browser would not open the library storage. Private windows sometimes block it.
        </p>
      ) : null}

      {empty ? (
        <EmptyLibrary dragging={dragging} importing={importing} onImport={onImport} />
      ) : null}

      {status === "ready" && books.length > 0 ? (
        <ul className="m-0 -mt-6 list-none p-0">
          {books.map((book) => (
            <BookRow key={book.id} book={book} now={now} onRemove={onRemove} />
          ))}
        </ul>
      ) : null}

      {dragging && books.length > 0 ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-[var(--radius-panel)] border border-accent bg-tint/90 text-[17px] text-ink"
        >
          Drop to add to your library
        </div>
      ) : null}
    </div>
  );
}

function EmptyLibrary({
  dragging,
  importing,
  onImport,
}: {
  dragging: boolean;
  importing: boolean;
  onImport: (files: File[]) => void;
}) {
  return (
    <section
      className={cn(
        "flex flex-col items-start gap-4 rounded-[var(--radius-panel)] border bg-ground px-6 py-10 transition-colors sm:px-10 sm:py-14",
        dragging ? "border-accent bg-tint" : "border-hairline",
      )}
    >
      <p lang="ja" className="font-jp text-[40px] leading-[1.1] font-medium tracking-[0.01em]">
        本棚
      </p>
      <h2 className="text-[22px] leading-[1.25] font-medium">Your library is empty</h2>
      <p className="max-w-[52ch] text-[16px] leading-[1.55] text-muted">
        Import an EPUB or a UTF-8 or Shift_JIS text file, such as an Aozora Bunko download. Ippo splits it
        into chapters, adds readings, and lets you look up any word and add it to your deck.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <ImportButton onImport={onImport} disabled={importing} />
        <span className="text-[14px] text-muted">or drop a file anywhere on this page</span>
      </div>
    </section>
  );
}
