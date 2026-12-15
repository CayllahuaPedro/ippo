import { ImportButton } from "./import-button";

type EmptyLibraryProps = {
  importing: boolean;
  onImport: (files: File[]) => void;
};

const SLOTS = ["本", "棚", "読"];

export function EmptyLibrary({ importing, onImport }: EmptyLibraryProps) {
  return (
    <section
      aria-labelledby="empty-library"
      className="grid items-center gap-10 border-t border-hairline pt-10 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-16 md:pt-14"
    >
      <div className="flex flex-col items-start gap-4">
        <h2
          id="empty-library"
          className="m-0 text-[28px] leading-[1.2] font-medium tracking-[-0.01em] sm:text-[32px]"
        >
          Your library is empty
        </h2>
        <p className="m-0 max-w-[52ch] text-[16px] leading-[1.6] text-muted">
          Import an EPUB, or a plain-text file such as an Aozora Bunko download in UTF-8 or Shift_JIS. Ippo
          splits it into chapters, adds readings, and lets you look up any word and add it to your deck.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
          <ImportButton onImport={onImport} disabled={importing} label="Choose a book file" />
          <span className="text-[14px] text-muted">or drop one anywhere on this page</span>
        </div>
      </div>

      <div aria-hidden className="grid grid-cols-3 items-end gap-4">
        {SLOTS.map((glyph, index) => (
          <span
            key={glyph}
            lang="ja"
            className="flex aspect-[2/3] items-center justify-center rounded-[3px_7px_7px_3px] border border-dashed border-handle font-jp text-[28px] text-faint"
            style={{ opacity: 1 - index * 0.25 }}
          >
            {glyph}
          </span>
        ))}
      </div>
    </section>
  );
}
