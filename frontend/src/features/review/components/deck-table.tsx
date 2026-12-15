import Link from "next/link";
import { IconBook, IconGlobe, IconVideo } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { dueIn } from "../model/due-in";
import { deckHref, isJapanese } from "../model/deck";
import type { DeckSummary, SourceKind } from "../types";
import { QUEUES } from "./styles";

const KIND_ICONS: Record<SourceKind, typeof IconBook> = {
  epub: IconBook,
  youtube: IconVideo,
  netflix: IconVideo,
  web: IconGlobe,
};

const KIND_NAMES: Record<SourceKind, string> = {
  epub: "Book",
  youtube: "YouTube video",
  netflix: "Netflix title",
  web: "Web page",
};

const cards = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;

function DeckDetail({ deck, now }: { deck: DeckSummary; now: Date }) {
  const resting = deck.counts.new + deck.counts.learning + deck.counts.due === 0;
  return (
    <span className="text-[14px] text-muted tabular-nums">
      <span className="hidden sm:inline">{KIND_NAMES[deck.kind]}, </span>
      {cards(deck.total)}
      {resting && deck.nextDueAt ? `, next due ${dueIn(deck.nextDueAt, now)}` : null}
    </span>
  );
}

export function DeckTable({ decks, now }: { decks: DeckSummary[]; now: Date }) {
  return (
    <div className="overflow-hidden rounded-[var(--radius-panel)] border border-hairline bg-ground">
      <table aria-label="Decks" className="w-full table-fixed border-collapse text-left">
        <colgroup>
          <col />
          <col className="w-[44px] sm:w-[88px]" />
          <col className="w-[76px] sm:w-[96px]" />
          <col className="w-[52px] sm:w-[88px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-hairline">
            <th scope="col" className="py-3 pl-4 text-[14px] font-normal text-muted sm:pl-6">
              Deck
            </th>
            {QUEUES.map(({ queue, label }) => (
              <th
                key={queue}
                scope="col"
                className="py-3 text-right text-[14px] font-normal text-muted last:pr-4 sm:last:pr-6"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {decks.map((deck) => {
            const Icon = KIND_ICONS[deck.kind];
            return (
              <tr
                key={deck.id}
                className="relative border-b border-hairline transition-colors last:border-b-0 hover:bg-wash"
              >
                <td className="py-4 pl-4 sm:pl-6">
                  <div className="flex min-w-0 items-start gap-2.5 sm:gap-3">
                    <Icon className="mt-[3px] size-5 shrink-0 text-muted" />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <Link
                        href={deckHref(deck.id)}
                        lang={isJapanese(deck.title) ? "ja" : undefined}
                        className={cn(
                          "line-clamp-2 text-[16px] leading-[1.45] font-medium text-ink no-underline after:absolute after:inset-0 hover:text-accent",
                          isJapanese(deck.title) && "font-jp",
                        )}
                      >
                        {deck.title}
                      </Link>
                      <DeckDetail deck={deck} now={now} />
                    </div>
                  </div>
                </td>
                {QUEUES.map(({ queue, mark }) => (
                  <td key={queue} className="py-4 text-right align-top last:pr-4 sm:last:pr-6">
                    <span
                      className={cn(
                        "inline-block pt-px text-[17px] leading-[1.45] font-medium tabular-nums underline underline-offset-[0.32em]",
                        deck.counts[queue] === 0 ? "text-faint decoration-transparent" : mark,
                      )}
                    >
                      {deck.counts[queue]}
                    </span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
