import type { AnalysisStatus } from "../hooks/use-chapter-analysis";

const NOTES: Record<AnalysisStatus, string | null> = {
  idle: null,
  loading:
    "Preparing the dictionary. The first time downloads about 30 MB and can take a minute; after that it opens at once.",
  analysing: "Adding readings to this chapter…",
  ready: "Click a word to look it up.",
  failed: "The dictionary could not load, so words cannot be looked up. The text is all here.",
};

export function AnalysisNote({ status }: { status: AnalysisStatus }) {
  const note = NOTES[status];
  return (
    <span role="status" aria-live="polite" className="basis-full text-faint xl:mt-4 xl:basis-auto xl:leading-[1.6]">
      {note}
    </span>
  );
}
