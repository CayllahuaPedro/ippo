"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { IconBack } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { useDeckOverview } from "../hooks/use-deck-overview";
import { anythingDue, isJapanese, studyHref } from "../model/deck";
import { dueIn } from "../model/due-in";
import type { DeckClient, DeckSummary } from "../types";
import { KIND_NAMES } from "./deck-kind";
import { DeckOptionsForm } from "./deck-options-form";
import { QueueCounts } from "./queue-counts";
import { SessionMessage } from "./session-message";
import { backLink, outline, pageTitle, primary } from "./styles";

const cards = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

type DeckOverviewProps = {
  deck: string;
  client?: DeckClient;
};

export function DeckOverview({ deck: deckId, client }: DeckOverviewProps) {
  const { status, deck, options, reload, save } = useDeckOverview(deckId, client);
  const [editing, setEditing] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const formId = useId();

  const closeOptions = () => {
    setEditing(false);
    toggle.current?.focus();
  };

  return (
    <div className="mx-auto flex w-full max-w-[728px] flex-1 flex-col gap-6 px-4 pt-8 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] sm:px-8 lg:pt-12 lg:pb-12">
      <header className="flex flex-col gap-3">
        <Link href="/review" className={backLink}>
          <IconBack className="size-5" />
          Decks
        </Link>
        {deck ? <DeckHeading deck={deck} /> : null}
      </header>

      {status === "loading" ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted">
          Loading the deck…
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
          title="Couldn't load this deck"
          actions={
            <button type="button" onClick={reload} className={primary}>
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

      {status === "ready" && deck && options ? (
        <>
          <section
            aria-label="Today"
            className="flex flex-col items-center gap-8 rounded-[var(--radius-panel)] border border-hairline bg-ground px-6 py-10 sm:py-12"
          >
            <QueueCounts counts={deck.counts} current={null} label="Due today" />
            {anythingDue([deck]) ? null : (
              <p role="status" className="text-center text-[15px] text-muted tabular-nums">
                Nothing to study right now.
                {deck.nextDueAt ? ` The next card is due ${dueIn(deck.nextDueAt, new Date())}.` : null}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {anythingDue([deck]) ? (
                <Link href={studyHref(deck.id)} className={cn(primary, "min-w-[160px]")}>
                  Study now
                </Link>
              ) : null}
              <button
                ref={toggle}
                type="button"
                aria-expanded={editing}
                aria-controls={editing ? formId : undefined}
                onClick={() => setEditing(!editing)}
                className={outline}
              >
                Options
              </button>
            </div>
          </section>

          {editing ? <DeckOptionsForm id={formId} options={options} onSave={save} onClose={closeOptions} /> : null}
        </>
      ) : null}
    </div>
  );
}

function DeckHeading({ deck }: { deck: DeckSummary }) {
  const japanese = isJapanese(deck.title);
  return (
    <div className="flex flex-col gap-1">
      <h1
        lang={japanese ? "ja" : undefined}
        className={cn(pageTitle, japanese && "font-jp tracking-[0.01em]")}
      >
        {deck.title}
      </h1>
      <p className="text-[15px] text-muted tabular-nums">
        {KIND_NAMES[deck.kind]}, {cards(deck.total)}
      </p>
    </div>
  );
}
