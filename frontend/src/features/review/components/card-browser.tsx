"use client";

import Link from "next/link";
import { useState } from "react";
import { IconBack } from "@/components/ui/icons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/cn";
import { useCardBrowser } from "../hooks/use-card-browser";
import { useDeckList } from "../hooks/use-deck-list";
import { FLAGS } from "../model/flags";
import type { BrowseClient, DeckClient, Flag } from "../types";
import { CardPanel } from "./card-panel";
import { CardTable } from "./card-table";
import { DeckSelect } from "./deck-select";
import { SessionMessage } from "./session-message";
import { backLink, field, outline, pageTitle, primary } from "./styles";

const ANY_FLAG = "any";
const count = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

type CardBrowserProps = { client?: BrowseClient; deckClient?: DeckClient };

export function CardBrowser({ client, deckClient }: CardBrowserProps) {
  const browser = useCardBrowser(client);
  const { decks } = useDeckList(deckClient);
  const { status, filter, setFilter, cards, total } = browser;
  const [selected, setSelected] = useState<string | null>(null);
  const beside = useMediaQuery("(min-width: 1024px)");
  const card = cards.find((c) => c.id === selected) ?? null;
  const close = () => setSelected(null);

  const panel = card ? (
    <CardPanel
      key={card.id}
      card={card}
      onEdit={(edit) => browser.edit(card.id, edit)}
      onDelete={() => browser.remove(card.id)}
      onClose={close}
    />
  ) : null;

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col gap-6 px-4 pt-8 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] sm:px-8 lg:pt-12 lg:pb-12">
      <header className="flex flex-col gap-3">
        <Link href="/review" className={backLink}>
          <IconBack className="size-5" />
          Decks
        </Link>
        <h1 className={pageTitle}>Cards</h1>
      </header>

      {status === "loading" ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted">
          Loading your cards…
        </p>
      ) : null}

      {status === "signed-out" ? (
        <SessionMessage
          japanese="ようこそ"
          title="Sign in to see your cards"
          actions={
            <Link href="/sign-in" className={primary}>
              Sign in
            </Link>
          }
        >
          Your cards live on your account, so the web app and Ippo for Chrome see the same ones.
        </SessionMessage>
      ) : null}

      {status === "failed" ? (
        <SessionMessage
          japanese="あれ？"
          title="Couldn't load your cards"
          actions={
            <button type="button" onClick={browser.reload} className={primary}>
              Try again
            </button>
          }
        >
          Check your connection, then try again.
        </SessionMessage>
      ) : null}

      {status === "ready" ? (
        <>
          <div role="search" className="flex flex-wrap gap-3">
            <input
              type="search"
              aria-label="Search cards"
              placeholder="Word, reading, meaning or sentence"
              value={filter.text}
              maxLength={100}
              onChange={(event) => setFilter({ ...filter, text: event.target.value })}
              className={cn(field, "min-w-0 flex-[1_1_260px] placeholder:text-faint")}
            />
            <DeckSelect
              decks={decks}
              value={filter.deck}
              onChange={(deck) => setFilter({ ...filter, deck })}
              className="flex-[1_1_160px] sm:max-w-[280px]"
            />
            <Select
              value={filter.flag === null ? ANY_FLAG : String(filter.flag)}
              onValueChange={(next) => setFilter({ ...filter, flag: next === ANY_FLAG ? null : (Number(next) as Flag) })}
            >
              <SelectTrigger aria-label="Flag" className="flex-[1_1_120px] sm:max-w-[160px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ANY_FLAG}>Any flag</SelectItem>
                {FLAGS.map(({ flag, name }) => (
                  <SelectItem key={flag} value={String(flag)}>
                    {name}
                  </SelectItem>
                ))}
                <SelectItem value="0">No flag</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <p role="status" className="text-[14px] text-muted tabular-nums">
            {browser.filtered ? `${count(total)} found` : count(total)}
          </p>

          {cards.length > 0 ? (
            <div className={cn("grid items-start gap-6", card && beside && "grid-cols-[minmax(0,1fr)_360px]")}>
              <div className="flex min-w-0 flex-col items-center gap-4">
                <div className="w-full">
                  <CardTable
                    cards={cards}
                    now={new Date()}
                    selected={card?.id ?? null}
                    onSelect={setSelected}
                    compact={card !== null && beside}
                  />
                </div>
                {browser.moreFailed ? (
                  <p role="alert" className="text-[15px] text-ink">
                    Couldn&apos;t load more cards. Try again.
                  </p>
                ) : null}
                {cards.length < total ? (
                  <button
                    type="button"
                    onClick={() => void browser.loadMore()}
                    disabled={browser.loadingMore}
                    className={cn(outline, "disabled:opacity-60")}
                  >
                    {browser.loadingMore ? "Loading…" : "Show more"}
                  </button>
                ) : null}
              </div>
              {card && beside ? (
                <aside
                  aria-label={`Edit ${card.word}`}
                  className="sticky top-[calc(var(--header-h)+24px)] max-h-[calc(100svh-var(--header-h)-48px)] overflow-y-auto rounded-[var(--radius-panel)] border border-hairline bg-ground p-5"
                >
                  {panel}
                </aside>
              ) : null}
            </div>
          ) : browser.filtered ? (
            <SessionMessage
              japanese="見つからない"
              title="No cards match"
              actions={
                <button type="button" onClick={browser.clear} className={outline}>
                  Clear filters
                </button>
              }
            >
              Try fewer filters, or part of the word.
            </SessionMessage>
          ) : (
            <SessionMessage
              japanese="一歩ずつ"
              title="No cards yet"
              actions={
                <Link href="/reader" className={primary}>
                  Open the reader
                </Link>
              }
            >
              Every word you add to a deck, from the reader or from Ippo for Chrome, shows up here.
            </SessionMessage>
          )}
        </>
      ) : null}

      {card && !beside ? (
        <Sheet open onClose={close} label={`Edit ${card.word}`} height="86svh">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+24px)]">
            {panel}
          </div>
        </Sheet>
      ) : null}
    </div>
  );
}
