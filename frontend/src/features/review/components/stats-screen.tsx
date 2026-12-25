"use client";

import Link from "next/link";
import { IconBack } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { useDeckList } from "../hooks/use-deck-list";
import { useStats } from "../hooks/use-stats";
import type { DeckClient, StatsClient } from "../types";
import { DueForecast } from "./due-forecast";
import { RetentionTable } from "./retention-table";
import { ReviewHeatmap } from "./review-heatmap";
import { SessionMessage } from "./session-message";
import { backLink, field, pageTitle, primary } from "./styles";

type StatsScreenProps = { client?: StatsClient; deckClient?: DeckClient };

export function StatsScreen({ client, deckClient }: StatsScreenProps) {
  const { status, stats, deck, setDeck, reload } = useStats(client);
  const { decks } = useDeckList(deckClient);

  return (
    <div className="mx-auto flex w-full max-w-[808px] flex-1 flex-col gap-8 px-4 pt-8 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] sm:px-8 lg:pt-12 lg:pb-12">
      <header className="flex flex-col gap-3">
        <Link href="/review" className={backLink}>
          <IconBack className="size-5" />
          Decks
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <h1 className={pageTitle}>Statistics</h1>
          {status === "ready" && decks.length > 1 ? (
            <select
              aria-label="Deck"
              value={deck ?? ""}
              onChange={(event) => setDeck(event.target.value || null)}
              className={cn(field, "w-full cursor-pointer sm:w-[260px]")}
            >
              <option value="">All decks</option>
              {decks.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </header>

      {status === "loading" ? (
        <p role="status" className="py-24 text-center text-[15px] text-muted">
          Loading your statistics…
        </p>
      ) : null}

      {status === "signed-out" ? (
        <SessionMessage
          japanese="ようこそ"
          title="Sign in to see your statistics"
          actions={
            <Link href="/sign-in" className={primary}>
              Sign in
            </Link>
          }
        >
          Your reviews are kept on your account.
        </SessionMessage>
      ) : null}

      {status === "failed" ? (
        <SessionMessage
          japanese="あれ？"
          title="Couldn't load your statistics"
          actions={
            <button type="button" onClick={reload} className={primary}>
              Try again
            </button>
          }
        >
          Check your connection, then try again.
        </SessionMessage>
      ) : null}

      {status === "ready" && stats ? (
        <>
          <ReviewHeatmap days={stats.heatmap} />
          <DueForecast days={stats.forecast} />
          <RetentionTable retention={stats.retention} />
        </>
      ) : null}
    </div>
  );
}
