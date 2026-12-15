"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { dueIn } from "../model/due-in";
import { useReviewKeys } from "../hooks/use-review-keys";
import { useReviewSession } from "../hooks/use-review-session";
import type { ReviewClient } from "../types";
import { QueueCounts } from "./queue-counts";
import { RatingBar } from "./rating-bar";
import { ReviewCard } from "./review-card";
import { SessionMessage } from "./session-message";

const primary =
  "flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-[15px] text-on-accent no-underline transition-colors hover:bg-accent-hover";
const outline =
  "flex cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] text-accent no-underline transition-colors hover:bg-tint";

const cards = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

export function ReviewSession({ client }: { client?: ReviewClient }) {
  const session = useReviewSession(client);
  const { status, current, revealed } = session;

  useReviewKeys({
    enabled: status === "reviewing",
    revealed,
    reveal: session.reveal,
    rate: (rating) => void session.rate(rating),
  });

  return (
    <div
      className={cn(
        "mx-auto flex w-full max-w-[728px] flex-1 flex-col gap-6 px-4 pt-8 sm:px-8 lg:pt-12",
        status === "reviewing"
          ? "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))]"
          : "pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] lg:pb-12",
      )}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em] sm:text-[36px]">Review</h1>
        {status === "reviewing" ? <QueueCounts counts={session.counts} current={session.queue} /> : null}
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
              <Link href="/reader" className={primary}>
                Keep reading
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
          <ReviewCard
            key={current.id}
            card={current}
            revealed={revealed}
            progress={session.progress}
            progressText={`${session.reviewed} of ${session.reviewed + session.remaining} reviewed`}
          />

          {session.saveFailed ? (
            <p
              role="alert"
              className="rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] text-ink"
            >
              That rating didn&apos;t save. Check your connection and rate the card again.
            </p>
          ) : null}

          <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-10 -mx-4 mt-auto bg-ground px-4 py-3 sm:-mx-8 sm:px-8 sm:pb-6 lg:pb-8">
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
