"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { IconBack, IconUndo } from "@/components/ui/icons";
import { ALL_DECKS, deckFilter, deckHref, isJapanese } from "../model/deck";
import { dueIn } from "../model/due-in";
import { useDeckOptions } from "../hooks/use-deck-options";
import { useReviewKeys } from "../hooks/use-review-keys";
import { useReviewSession } from "../hooks/use-review-session";
import { useWordAudio } from "../hooks/use-word-audio";
import type { Speaker } from "../model/speech";
import type { CardEdit, DeckClient, Flag, ReviewClient } from "../types";
import { CardEditor } from "./card-editor";
import { CardMenu } from "./card-menu";
import { CardTimer } from "./card-timer";
import { ConfirmDelete } from "./confirm-delete";
import { Modal } from "./modal";
import { QueueCounts } from "./queue-counts";
import { RatingBar } from "./rating-bar";
import { ReviewCard } from "./review-card";
import { SessionMessage } from "./session-message";
import { backLink, outline, pageTitle, primary } from "./styles";

const cards = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

type ReviewSessionProps = {
  client?: ReviewClient;
  deckClient?: DeckClient;
  deck?: string;
  speaker?: Speaker;
};

export function ReviewSession({ client, deckClient, deck = ALL_DECKS, speaker }: ReviewSessionProps) {
  const session = useReviewSession(client, deckFilter(deck));
  const options = useDeckOptions(deckFilter(deck), deckClient);
  const { status, current, revealed } = session;
  const audio = useWordAudio(status === "reviewing" ? current : null, revealed, speaker);
  const everyDeck = deck === ALL_DECKS;
  const title = everyDeck ? "All decks" : (session.deck?.title ?? "Review");
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function attempt(action: () => Promise<void>, failure: string) {
    setBusy(true);
    try {
      await action();
      setActionError(null);
    } catch (error) {
      console.error("[ippo] card action failed", error);
      setActionError(failure);
    } finally {
      setBusy(false);
    }
  }

  const open = (next: "edit" | "delete") => {
    if (!current) return;
    setActionError(null);
    setDialog(next);
  };
  const close = () => {
    setActionError(null);
    setDialog(null);
  };
  const save = (edit: CardEdit) =>
    attempt(async () => {
      await session.edit(edit);
      setDialog(null);
    }, "That edit didn't save. Check your connection and try again.");
  const remove = () =>
    attempt(async () => {
      await session.remove();
      setDialog(null);
    }, "The card wasn't deleted. Check your connection and try again.");
  const toggleFlag = (flag: Flag) => {
    if (!current || busy) return;
    void attempt(
      () => session.edit({ flag: current.flag === flag ? 0 : flag }),
      "That flag didn't save. Check your connection and try again.",
    );
  };

  useReviewKeys({
    enabled: (status === "reviewing" || session.canUndo) && dialog === null,
    revealed,
    reveal: session.reveal,
    rate: (rating) => void session.rate(rating),
    undo: () => void session.undo(),
    edit: () => open("edit"),
    flag: toggleFlag,
    remove: () => open("delete"),
    replay: () => audio?.word(),
    replaySentence: () => audio?.sentence(),
  });

  const errorMessage = actionError ? (
    <p
      role="alert"
      className="rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] text-ink"
    >
      {actionError}
    </p>
  ) : null;

  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-[728px] flex-1 flex-col gap-6 px-4 pt-8 sm:px-8 lg:pt-12",
        status === "reviewing"
          ? "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))]"
          : "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] lg:pb-12",
      )}
    >
      <header className="flex flex-col gap-3">
        <Link href={everyDeck ? "/review" : deckHref(deck)} className={backLink}>
          <IconBack className="size-5" />
          {everyDeck ? "Decks" : "Overview"}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h1
            lang={isJapanese(title) ? "ja" : undefined}
            className={cn(pageTitle, isJapanese(title) && "font-jp tracking-[0.01em]")}
          >
            {title}
          </h1>
          <div className="flex items-center gap-4">
            {session.canUndo ? (
              <button
                type="button"
                onClick={() => void session.undo()}
                disabled={session.saving}
                aria-keyshortcuts="Control+Z"
                title="Undo · Ctrl+Z"
                className="flex cursor-pointer items-center gap-1.5 rounded-[var(--radius-control)] px-2 py-1 text-[15px] text-muted transition-colors hover:text-accent disabled:opacity-60"
              >
                <IconUndo className="size-4" />
                Undo
              </button>
            ) : null}
            {status === "reviewing" ? <QueueCounts counts={session.counts} current={session.queue} /> : null}
          </div>
        </div>
      </header>

      {status === "loading" ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted">
          Loading your cards…
        </p>
      ) : null}

      {status === "signed-out" ? (
        <SessionMessage
          japanese="ようこそ"
          title="Sign in to review your cards"
          actions={
            <Link href="/sign-in" className={primary}>
              Sign in
            </Link>
          }
        >
          Your deck lives on your account, so the web app and Ippo for Chrome see the same cards.
        </SessionMessage>
      ) : null}

      {status === "failed" ? (
        <SessionMessage
          japanese="あれ？"
          title="Couldn't load your cards"
          actions={
            <button type="button" onClick={session.reload} className={primary}>
              Try again
            </button>
          }
        >
          Check that the Ippo API is running, then try again.
        </SessionMessage>
      ) : null}

      {status === "missing" ? (
        <SessionMessage
          japanese="あれ？"
          title="This deck isn't here"
          actions={
            <Link href="/review" className={primary}>
              Back to decks
            </Link>
          }
        >
          It may have been emptied, or the link belongs to another account.
        </SessionMessage>
      ) : null}

      {status === "waiting" && session.nextDueAt ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted tabular-nums">
          {cards(session.reviewed)} reviewed. The next card comes back {dueIn(session.nextDueAt, new Date())}.
        </p>
      ) : null}

      {status === "done" ? (
        <SessionMessage
          japanese={session.reviewed > 0 ? "お疲れさま" : "一歩ずつ"}
          title={session.reviewed > 0 ? "All caught up" : "Nothing to review yet"}
          actions={
            <>
              <button type="button" onClick={session.reload} className={outline}>
                Check again
              </button>
              <Link href={everyDeck ? "/review" : deckHref(deck)} className={primary}>
                {everyDeck ? "Back to decks" : "Back to the deck"}
              </Link>
            </>
          }
        >
          {session.reviewed > 0 ? (
            <p className="tabular-nums">
              {cards(session.reviewed)} reviewed.
              {session.nextDueAt ? ` The next one is due ${dueIn(session.nextDueAt, new Date())}.` : null}
            </p>
          ) : session.nextDueAt ? (
            <p>The next card is due {dueIn(session.nextDueAt, new Date())}.</p>
          ) : (
            <p>
              Click a word in a YouTube or Netflix subtitle with Ippo for Chrome and choose
              &ldquo;Añadir al mazo&rdquo;. It shows up here with the sentence you found it in.
            </p>
          )}
        </SessionMessage>
      ) : null}

      {status === "reviewing" && current ? (
        <>
          <div className="lg:pt-[4vh]">
            <ReviewCard
              key={current.id}
              card={current}
              revealed={revealed}
              audio={audio}
              progress={session.progress}
              progressText={`${session.reviewed} of ${session.reviewed + session.remaining} reviewed`}
              aside={
                <div className="flex items-center gap-2">
                  {options?.showTimer ? <CardTimer key={current.id} /> : null}
                  <CardMenu
                    flag={current.flag}
                    onEdit={() => open("edit")}
                    onFlag={toggleFlag}
                    onDelete={() => open("delete")}
                  />
                </div>
              }
            />
          </div>

          {dialog === null ? errorMessage : null}

          {dialog === "edit" ? (
            <Modal title="Edit card" onClose={close}>
              {errorMessage}
              <CardEditor card={current} onSave={save} onCancel={close} />
            </Modal>
          ) : null}

          {dialog === "delete" ? (
            <Modal title="Delete this card?" onClose={close}>
              {errorMessage}
              <ConfirmDelete word={current.word} busy={busy} onConfirm={() => void remove()} onCancel={close} />
            </Modal>
          ) : null}

          {session.saveFailed ? (
            <p
              role="alert"
              className="rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] text-ink"
            >
              That rating didn&apos;t save. Check your connection and rate the card again.
            </p>
          ) : null}

          <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 -mx-4 mt-auto bg-ground lg:mt-0 px-4 py-3 sm:-mx-8 sm:px-8 sm:pb-6 lg:pb-8">
            {revealed ? (
              <RatingBar
                intervals={current.intervals}
                now={new Date()}
                onRate={(rating) => void session.rate(rating)}
                disabled={session.saving}
              />
            ) : (
              <button
                type="button"
                onClick={session.reveal}
                aria-keyshortcuts="Space"
                className={cn(primary, "min-h-[64px] w-full")}
              >
                Show answer
                <kbd aria-hidden className="ml-3 hidden font-[inherit] text-[13px] opacity-70 sm:inline">
                  Space
                </kbd>
              </button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
