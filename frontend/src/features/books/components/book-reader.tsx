"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { Sheet } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  DisplaySettings,
  type FuriganaMode,
  PassageText,
  popupPosition,
  type ReaderMode,
  type TokenPick,
  useReaderSettings,
  WordEntry,
  WordLegend,
  WordPopup,
} from "@/features/reader";
import { useBook } from "../hooks/use-book";
import { useChapterAnalysis } from "../hooks/use-chapter-analysis";
import { useDeck } from "../hooks/use-deck";
import { useFlash } from "../hooks/use-flash";
import { useReaderLoader } from "../hooks/use-reader-loader";
import { useReadingPosition } from "../hooks/use-reading-position";
import { useWordEntry } from "../hooks/use-word-entry";
import { progressLabel } from "../model/book-meta";
import { analysedParagraph, plainParagraph } from "../model/paragraphs";
import { readingProgress } from "../model/progress";
import { pendingMessage } from "../model/reader-loader";
import { AnalysisNote } from "./analysis-note";
import { ChapterNav } from "./chapter-nav";
import { LoaderPanel } from "./loader-panel";
import { MineButton } from "./mine-button";
import { PendingToast } from "./pending-toast";
import { ReaderMessage } from "./reader-message";
import { ReadingBar } from "./reading-bar";

const DESKTOP = "(min-width: 1024px)";
const TOAST_MS = 2600;

const modeOptions: { value: ReaderMode; label: string }[] = [
  { value: "learn", label: "Learn" },
  { value: "book", label: "Book" },
  { value: "dense", label: "Dense" },
];

const furiganaOptions: { value: FuriganaMode; label: string }[] = [
  { value: "hover", label: "On hover" },
  { value: "always", label: "Always" },
  { value: "off", label: "Off" },
];

export function BookReader({ bookId }: { bookId: string }) {
  const { furigana, setFurigana, mode, setMode } = useReaderSettings();
  const isDesktop = useMediaQuery(DESKTOP);
  const paneRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [pick, setPick] = useState<TokenPick | null>(null);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const [paragraphOnScreen, setParagraphOnScreen] = useState(0);

  const { status, book, chapter, chapterIndex, startParagraph, savePosition, goToChapter } = useBook(bookId);
  const texts = useMemo(() => chapter?.paragraphs ?? null, [chapter]);
  const analysis = useChapterAnalysis(texts, startParagraph);
  const { deck, signedOut, add } = useDeck();

  const awaitingAnalysis = analysis.status === "loading" || analysis.status === "analysing";
  const paragraphs = useMemo(
    () =>
      (texts ?? []).map((text, index) => {
        const tokens = analysis.tokens[index];
        return tokens ? analysedParagraph(index, tokens, deck) : plainParagraph(index, text, awaitingAnalysis);
      }),
    [texts, analysis.tokens, deck, awaitingAnalysis],
  );
  const loader = useReaderLoader({
    analysis: analysis.status,
    analysed: analysis.tokens.filter(Boolean).length,
    paragraphs: texts?.length ?? 0,
  });
  const toast = useFlash(TOAST_MS);
  const onTextClick = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as Element;
      const waiting = target.closest("[data-pending]");
      const unavailable = analysis.status === "failed" && target.closest("[data-paragraph]");
      if (waiting || unavailable) toast.flash();
    },
    [analysis.status, toast],
  );

  const chapterKey = chapter ? `${chapter.bookId}:${chapter.index}` : null;
  const onPositionChange = useCallback(
    (paragraph: number) => {
      setParagraphOnScreen(paragraph);
      void savePosition(paragraph);
    },
    [savePosition],
  );
  useReadingPosition(textRef, chapterKey, startParagraph, onPositionChange);

  const word = useWordEntry(pick, {
    book: { id: bookId, title: book?.title ?? "" },
    chapter: chapterIndex,
    paragraphs: texts ?? [],
    deck,
    onMined: add,
  });

  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (!pick || !pane) return;
    setPosition(popupPosition(pick.rect, pane.getBoundingClientRect()));
  }, [pick]);

  const openChapter = useCallback(
    (index: number) => {
      setPick(null);
      setParagraphOnScreen(0);
      goToChapter(index);
    },
    [goToChapter],
  );

  if (status === "missing") {
    return (
      <ReaderMessage japanese="見つかりません" title="This book is not on this device">
        Imported books live in the browser they were imported into. Import the file again from your library to
        read it here.
      </ReaderMessage>
    );
  }
  if (status === "failed") {
    return (
      <ReaderMessage japanese="開けません" title="This book could not be opened">
        The browser storage did not respond. Reload the page, or import the book again.
      </ReaderMessage>
    );
  }
  if (!book) {
    return <p className="px-4 pt-10 text-[15px] text-muted sm:px-8 lg:px-12">Opening the book…</p>;
  }

  const progress = readingProgress(book.chapterLengths, {
    chapter: chapterIndex,
    charsIntoChapter: (texts ?? []).slice(0, paragraphOnScreen).reduce((sum, p) => sum + p.length, 0),
  });
  const entry = word.entry;
  const entryProps = entry
    ? { entry, actions: <MineButton state={word.mineState} onMine={() => void word.mine()} /> }
    : null;
  const chapterTitle = book.chapterTitles[chapterIndex];
  const textOpensWithTitle = texts?.[0] === chapterTitle;

  return (
    <div
      ref={paneRef}
      data-furi={furigana}
      className="relative flex min-w-0 flex-1 flex-col px-4 pt-6 pb-28 sm:px-8 lg:px-12 lg:pt-8 lg:pb-14"
    >
      <ReadingBar
        title={book.title}
        chapterTitles={book.chapterTitles}
        chapter={chapterIndex}
        progress={progress}
        onGo={openChapter}
      />

      <header className="flex flex-col gap-2 pt-6 pb-8 lg:pb-10">
        <h1 lang="ja" className="font-jp text-[32px] leading-[1.2] font-medium tracking-[0.01em] sm:text-[44px]">
          {book.title}
        </h1>
        {book.author ? (
          <p lang="ja" className="font-jp text-[18px] text-muted sm:text-[20px]">
            {book.author}
          </p>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 border-t border-hairline pt-6 xl:grid-cols-[140px_minmax(0,1fr)] xl:gap-10 xl:pt-9">
        <aside
          aria-label="About this book"
          className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] leading-[1.9] text-muted xl:flex-col xl:gap-0"
        >
          <span className="tabular-nums">
            Chapter {chapterIndex + 1} of {book.chapterTitles.length}
          </span>
          <span className="tabular-nums">{progressLabel(progress)} through the book</span>
          {signedOut ? (
            <span>
              <Link href="/sign-in" className="text-accent">
                Sign in
              </Link>{" "}
              to add words to your deck
            </span>
          ) : null}
          <AnalysisNote status={analysis.status} />
        </aside>

        <div className="flex min-w-0 flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <Segmented label="Reading mode" size="sm" value={mode} options={modeOptions} onChange={setMode} />
            <span className="flex-1" />
            <DisplaySettings />
            <div className="hidden items-center gap-3 lg:flex">
              <span aria-hidden className="text-[14px] text-muted">
                Furigana
              </span>
              <Segmented label="Furigana" size="sm" value={furigana} options={furiganaOptions} onChange={setFurigana} />
            </div>
          </div>

          {chapterTitle && !textOpensWithTitle ? (
            <h2 lang="ja" className="font-jp text-[22px] leading-[1.4] font-medium">
              {chapterTitle}
            </h2>
          ) : null}

          <LoaderPanel view={loader.view} visible={loader.visible} />

          <div ref={textRef} onClick={onTextClick}>
            {chapter ? (
              <PassageText paragraphs={paragraphs} mode={mode} selectedTokenId={pick?.key ?? null} onSelect={setPick} />
            ) : (
              <p className="text-[15px] text-muted">Loading the chapter…</p>
            )}
          </div>

          <ChapterNav titles={book.chapterTitles} current={chapterIndex} onGo={openChapter} />

          <div className="border-t border-hairline pt-5">
            <WordLegend />
          </div>
        </div>
      </div>

      <PendingToast message={pendingMessage(loader.view)} shown={toast.shown} />

      {entryProps && isDesktop ? (
        <WordPopup {...entryProps} position={position} onClose={() => setPick(null)} />
      ) : null}

      {!isDesktop ? (
        <Sheet
          open={Boolean(entryProps)}
          onClose={() => setPick(null)}
          label={entry ? `${entry.lemma} — dictionary entry` : "Dictionary entry"}
          height="auto"
        >
          {entryProps ? (
            <div className="flex flex-col gap-4 overflow-y-auto px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <WordEntry {...entryProps} />
            </div>
          ) : null}
        </Sheet>
      ) : null}
    </div>
  );
}
