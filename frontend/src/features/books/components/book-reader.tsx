"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/cn";
import { learner } from "@/lib/fixtures";
import {
  type Conversation,
  tutorAvailable,
  TutorButton,
  TutorFurigana,
  TutorPanel,
  TutorWindow,
  useConversationStore,
  useTutorChat,
} from "@/features/tutor";
import {
  PassageText,
  textScale,
  type TokenPick,
  tokenText,
  useReaderSettings,
  WordLegend,
  useSelectingClick,
} from "@/features/reader";
import { useBook } from "../hooks/use-book";
import { useChapterAnalysis } from "../hooks/use-chapter-analysis";
import { useDeck } from "../hooks/use-deck";
import { useFlash } from "../hooks/use-flash";
import { useKeyShortcut } from "../hooks/use-key-shortcut";
import { useKnownWords } from "../hooks/use-known-words";
import { useLookup } from "../hooks/use-lookup";
import { usePanelPosition } from "../hooks/use-panel-position";
import { useReaderLoader } from "../hooks/use-reader-loader";
import { useReadingPosition } from "../hooks/use-reading-position";
import { useScrolledPast } from "../hooks/use-scrolled-past";
import { useSelection } from "../hooks/use-selection";
import { useTranslation } from "../hooks/use-translation";
import { useWordEntry } from "../hooks/use-word-entry";
import { annotateJapanese } from "../model/annotate-japanese";
import { chapterName } from "../model/book-meta";
import { explainTopic } from "../model/explain-topic";
import { analysedParagraph, paragraphId, paragraphIndexOf, plainParagraph } from "../model/paragraphs";
import { readingProgress } from "../model/progress";
import { readerFontStack } from "../model/reader-fonts";
import { pendingMessage } from "../model/reader-loader";
import { AnalysisNote } from "./analysis-note";
import { ChapterNav } from "./chapter-nav";
import { DisplayMenu } from "./display-menu";
import { LoaderPanel } from "./loader-panel";
import { LookUpView } from "./look-up-view";
import { PendingToast } from "./pending-toast";
import { readerFontFaces } from "./reader-font-faces";
import { ReaderMessage } from "./reader-message";
import { ReadingBar } from "./reading-bar";
import { SelectionPanel } from "./selection-panel";
import { TranslateView } from "./translate-view";

const DESKTOP = "(min-width: 1024px)";
/** The site header (72px on desktop) plus the 48px reading bar. */
const STICKY_BARS_PX = 120;
const TOAST_MS = 2600;

export function BookReader({ bookId }: { bookId: string }) {
  const settings = useReaderSettings();
  const { furigana, mode, textSize, font, explainIn } = settings;
  const translateTo = settings.translateTo ?? explainIn;
  const isDesktop = useMediaQuery(DESKTOP);
  const paneRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [titleRef, titleScrolledPast] = useScrolledPast<HTMLHeadingElement>(STICKY_BARS_PX);
  const panelRef = useRef<HTMLDivElement>(null);
  const [paragraphOnScreen, setParagraphOnScreen] = useState(0);

  const { status, book, chapter, chapterIndex, startParagraph, savePosition, goToChapter } = useBook(bookId);
  const texts = useMemo(() => chapter?.paragraphs ?? null, [chapter]);
  const analysis = useChapterAnalysis(texts, startParagraph, book?.names);
  const { deck, signedOut, add } = useDeck();
  const { known, markKnown, markUnknown } = useKnownWords();
  const conversations = useConversationStore();
  const chat = useTutorChat({ level: learner.level, knownWords: learner.knownWords, explainIn }, conversations);

  const awaitingAnalysis = analysis.status === "loading" || analysis.status === "analysing";
  const selection = useSelection({ root: textRef, texts, tokens: analysis.tokens, awaiting: awaitingAnalysis });
  const { selected, view, clear, dropText, tap, show, openTutor } = selection;
  const lookup = useLookup(selected);
  const lookedUp = lookup.kind === "word" ? lookup.token : null;
  const paragraph = selected?.range.paragraph;
  const { translation, retry } = useTranslation({
    text: selected && !selected.tooLong ? selected.text : null,
    to: translateTo,
    active: view === "translate",
  });
  const pick = useMemo(
    () => (paragraph && lookedUp ? { key: `${paragraph}-${lookedUp.id}`, token: lookedUp } : null),
    [paragraph, lookedUp],
  );
  const paragraphs = useMemo(
    () =>
      (texts ?? []).map((text, index) => {
        const tokens = analysis.tokens[index];
        return tokens
          ? analysedParagraph(index, tokens, { known, deck })
          : plainParagraph(index, text, awaitingAnalysis);
      }),
    [texts, analysis.tokens, known, deck, awaitingAnalysis],
  );
  const loader = useReaderLoader({
    analysis: analysis.status,
    analysed: analysis.tokens.filter(Boolean).length,
    paragraphs: texts?.length ?? 0,
  });
  const toast = useFlash(TOAST_MS);
  const press = useSelectingClick();
  const onTextClick = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as Element;
      const waiting = target.closest("[data-pending]");
      const unavailable = analysis.status === "failed" && target.closest("[data-paragraph]");
      if (press.selected()) return;
      if (waiting || unavailable) toast.flash();
      if (!target.closest("[data-word]") && view !== "tutor") clear();
    },
    [analysis.status, toast, view, clear, press],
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
    known,
    onMined: add,
  });

  const pickedItem = pick?.token.entryId ?? null;
  const shownState = word.entry?.state;
  const canMarkKnown = Boolean(pickedItem) && (shownState === "known" || shownState === "unknown");
  const toggleKnown = useCallback(() => {
    if (!pickedItem || !canMarkKnown) return;
    void (shownState === "known" ? markUnknown : markKnown)(pickedItem);
  }, [pickedItem, canMarkKnown, shownState, markKnown, markUnknown]);
  useKeyShortcut("k", toggleKnown, canMarkKnown && view === "look-up");

  const onSelect = useCallback(
    ({ key, token }: TokenPick) => {
      const index = paragraphIndexOf(key);
      const start = token.start;
      if (index === null || start === undefined) return;
      tap({ paragraph: paragraphId(index), start, end: start + tokenText(token).length });
    },
    [tap],
  );
  const explain = () => {
    if (!selected) return;
    chat.explain(
      explainTopic({
        book: { id: bookId, title: book?.title ?? "" },
        selected,
        tapped: selection.state.kind === "text" && selection.state.tapped,
        lemma: word.entry?.lemma,
        texts: texts ?? [],
      }),
    );
    show("tutor");
  };

  const about = { bookId, bookTitle: book?.title ?? "" };
  const askFreely = () => {
    const text = selected && !selected.tooLong ? selected.text : undefined;
    chat.compose({ ...about, sentence: text });
    openTutor(text !== undefined);
  };
  const startOver = () => {
    chat.compose(about);
    openTutor(false);
  };
  const openConversation = (conversation: Conversation) => {
    chat.open(conversation);
    openTutor(false);
  };
  const removeText = () => {
    chat.detach();
    openTutor(false);
  };

  const panelView = selection.tooLong ? "too-long" : !selected || view === "tutor" ? null : view;
  const placedFor = useMemo(
    () => (panelView && isDesktop ? { panelView, selected, paragraphs, mode, textSize, font } : null),
    [panelView, isDesktop, selection.state, selected, paragraphs, mode, textSize, font],
  );
  const position = usePanelPosition(paneRef, panelRef, placedFor);

  const openChapter = useCallback(
    (index: number) => {
      dropText();
      setParagraphOnScreen(0);
      goToChapter(index);
    },
    [goToChapter, dropText],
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
  const readerStyle = {
    "--font-reader-jp": readerFontStack[font],
    "--reader-scale": textScale(textSize),
  } as React.CSSProperties;
  const chapterTitle = chapterName(book.chapterTitles, chapterIndex);
  const textOpensWithTitle = texts?.[0] === chapterTitle;

  const tutor = (
    <TutorFurigana value={annotateJapanese}>
      <TutorPanel
        chat={chat}
        store={conversations}
        autoFocus={isDesktop}
        onNew={startOver}
        onOpen={openConversation}
        onRemoveText={removeText}
        onShow={selected ? show : null}
        onClose={selection.closeTutor}
      />
    </TutorFurigana>
  );

  return (
    <div data-furi={furigana} className="flex min-w-0 flex-1">
      <div
        ref={paneRef}
        style={readerStyle}
        className={cn(
          readerFontFaces,
          "relative flex min-w-0 flex-1 flex-col px-4 pt-6 pb-28 sm:px-8 lg:px-12 lg:pt-8 lg:pb-14",
        )}
      >
        <ReadingBar
          title={book.title}
          showTitle={titleScrolledPast}
          chapterTitles={book.chapterTitles}
          chapter={chapterIndex}
          progress={progress}
          onGo={openChapter}
        >
          <DisplayMenu
            mode={mode}
            furigana={furigana}
            textSize={textSize}
            font={font}
            explainIn={explainIn}
            onMode={settings.setMode}
            onFurigana={settings.setFurigana}
            onTextSize={settings.setTextSize}
            onFont={settings.setFont}
            onExplainIn={settings.setExplainIn}
          />
        </ReadingBar>

        <header className="flex flex-col items-center gap-2 pt-10 pb-10 text-center lg:pt-14 lg:pb-12">
          <h1
            ref={titleRef}
            lang="ja"
            className="m-0 font-jp text-[32px] leading-[1.2] font-medium tracking-[0.01em] sm:text-[44px]"
          >
            {book.title}
          </h1>
          {book.author ? (
            <p lang="ja" className="m-0 font-jp text-[18px] text-muted sm:text-[20px]">
              {book.author}
            </p>
          ) : null}
          <span aria-hidden className="mt-4 h-px w-12 bg-hairline" />
          <p className="m-0 mt-2 text-[14px] text-muted">
            <span className="tabular-nums">
              Chapter {chapterIndex + 1} of {book.chapterTitles.length}
            </span>
            {signedOut ? (
              <>
                .{" "}
                <Link href="/sign-in" className="text-accent">
                  Sign in
                </Link>{" "}
                to add words to your deck
              </>
            ) : null}
          </p>
          <AnalysisNote status={analysis.status} />
        </header>

        <div className="mx-auto flex w-full max-w-[920px] min-w-0 flex-col gap-8">
          {chapterTitle && !textOpensWithTitle ? (
            <h2 lang="ja" className="m-0 text-center font-reader text-[22px] leading-[1.4] font-medium">
              {chapterTitle}
            </h2>
          ) : null}

          <LoaderPanel view={loader.view} visible={loader.visible} />

          <div
            ref={textRef}
            onPointerDown={press.onPointerDown}
            onClick={onTextClick}
            data-marked={selected && !selection.tooLong && !selection.selecting ? "" : undefined}
            className={cn(mode !== "dense" && "[&>div]:mx-auto")}
          >
            {chapter ? (
              <PassageText
                paragraphs={paragraphs}
                mode={mode}
                selectedTokenId={null}
                selection={selection.tooLong ? null : selected?.range}
                onSelect={onSelect}
              />
            ) : (
              <p className="text-[15px] text-muted">Loading the chapter…</p>
            )}
          </div>

          <ChapterNav titles={book.chapterTitles} current={chapterIndex} onGo={openChapter} />

          <div className="border-t border-hairline pt-5">
            <WordLegend />
          </div>
        </div>

        <PendingToast message={pendingMessage(loader.view)} shown={toast.shown} />

        {panelView ? (
          <SelectionPanel
            text={selected?.text ?? ""}
            view={panelView}
            desktop={isDesktop}
            position={position}
            onShow={show}
            onExplain={explain}
            onClose={clear}
            panelRef={panelRef}
          >
            {panelView === "look-up" ? (
              <LookUpView
                lookup={lookup}
                entry={word.entry}
                entryStatus={word.lookup}
                mineState={word.mineState}
                onMine={() => void word.mine()}
                onToggleKnown={toggleKnown}
              />
            ) : null}
            {panelView === "translate" ? (
              <TranslateView
                translation={translation}
                to={translateTo}
                onTo={settings.setTranslateTo}
                onRetry={retry}
              />
            ) : null}
          </SelectionPanel>
        ) : null}

        {!isDesktop ? (
          <Sheet open={view === "tutor"} onClose={selection.closeTutor} label="Tutor">
            <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {view === "tutor" ? tutor : null}
            </div>
          </Sheet>
        ) : null}
      </div>

      {isDesktop && view === "tutor" ? <TutorWindow>{tutor}</TutorWindow> : null}
      {tutorAvailable && view !== "tutor" && (isDesktop || !panelView) ? <TutorButton onClick={askFreely} /> : null}
    </div>
  );
}
