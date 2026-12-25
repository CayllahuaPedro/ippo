"use client";

import Link from "next/link";
import { useDeckList } from "../hooks/use-deck-list";
import { ALL_DECKS, anythingDue, cardTotal, deckHref } from "../model/deck";
import type { DeckClient } from "../types";
import { DeckTable } from "./deck-table";
import { SessionMessage } from "./session-message";
import { primary, textLink } from "./styles";

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;

export function DeckList({ client }: { client?: DeckClient }) {
  const { status, decks, reload } = useDeckList(client);
  const ready = status === "ready" && decks.length > 0;
  const due = ready && anythingDue(decks);

  return (
    <div className="mx-auto flex w-full max-w-[728px] flex-1 flex-col gap-6 px-4 pt-8 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] sm:px-8 lg:pt-12 lg:pb-12">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="text-[28px] leading-tight font-medium tracking-[-0.01em] sm:text-[36px]">Review</h1>
        {ready ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/review/browse" className={textLink}>
              Browse cards
            </Link>
            <Link href="/review/stats" className={textLink}>
              Statistics
            </Link>
            {due ? (
              <Link href={deckHref(ALL_DECKS)} className={primary}>
                Study all
              </Link>
            ) : (
              <p className="text-[15px] text-muted">All caught up for today</p>
            )}
          </div>
        ) : null}
      </header>

      {status === "loading" ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted">
          Loading your decks…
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
          Your decks live on your account, so the web app and Ippo for Chrome see the same cards.
        </SessionMessage>
      ) : null}

      {status === "failed" ? (
        <SessionMessage
          japanese="あれ？"
          title="Couldn't load your decks"
          actions={
            <button type="button" onClick={reload} className={primary}>
              Try again
            </button>
          }
        >
          Check that the Ippo API is running, then try again.
        </SessionMessage>
      ) : null}

      {status === "ready" && decks.length === 0 ? (
        <SessionMessage
          japanese="一歩ずつ"
          title="No decks yet"
          actions={
            <Link href="/reader" className={primary}>
              Open the reader
            </Link>
          }
        >
          <p>
            Every book, video or page you mine words from becomes its own deck. Click a word in a YouTube or
            Netflix subtitle with Ippo for Chrome and choose &ldquo;Añadir al mazo&rdquo;, or choose &ldquo;Add to
            deck&rdquo; on a word in the reader.
          </p>
        </SessionMessage>
      ) : null}

      {ready ? (
        <>
          <DeckTable decks={decks} now={new Date()} />
          {decks.length > 1 ? (
            <p className="text-[14px] text-muted tabular-nums">
              {count(cardTotal(decks), "card")} in {count(decks.length, "deck")}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
