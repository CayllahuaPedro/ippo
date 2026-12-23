import { cn } from "@/lib/cn";
import { isJapanese } from "../model/deck";
import { dueLabel } from "../model/due-label";
import type { BrowsedCard } from "../types";
import { FlagMarker } from "./flag-marker";

type CardTableProps = {
  cards: BrowsedCard[];
  now: Date;
  selected: string | null;
  onSelect: (id: string) => void;
  /** The editor sits beside the table, so the deck column gives up its room. */
  compact: boolean;
};

const head = "py-3 pr-4 text-[14px] font-normal text-muted";
const cell = "py-3.5 pr-4 align-top text-[15px] leading-[1.45]";

export function CardTable({ cards, now, selected, onSelect, compact }: CardTableProps) {
  const deckColumn = compact ? "hidden xl:table-cell" : "hidden lg:table-cell";
  return (
    <div className="overflow-hidden rounded-[var(--radius-panel)] border border-hairline bg-ground">
      <table aria-label="Cards" className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-hairline">
            <th scope="col" className={cn(head, "pl-4 sm:w-[24%] sm:pl-6")}>
              Word
            </th>
            <th scope="col" className={cn(head, "hidden sm:table-cell")}>
              Meaning
            </th>
            <th scope="col" className={cn(head, "w-[26%]", deckColumn)}>
              Deck
            </th>
            <th scope="col" className={cn(head, "w-[104px] text-right sm:w-[124px]")}>
              Due
            </th>
            <th scope="col" className={cn(head, "w-[40px] sm:w-[60px]")}>
              <span className="sr-only sm:not-sr-only">Flag</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {cards.map((card) => (
            <tr
              key={card.id}
              className={cn(
                "relative border-b border-hairline transition-colors last:border-b-0",
                card.id === selected ? "bg-tint" : "hover:bg-wash",
              )}
            >
              <td className="py-3.5 pr-4 pl-4 align-top sm:pl-6">
                <button
                  type="button"
                  lang="ja"
                  onClick={() => onSelect(card.id)}
                  aria-haspopup="dialog"
                  aria-expanded={card.id === selected}
                  className="block max-w-full cursor-pointer truncate text-left font-jp text-[17px] leading-[1.45] font-medium text-ink after:absolute after:inset-0"
                >
                  {card.word}
                </button>
                <span lang="ja" className="block truncate font-jp text-[14px] text-muted">
                  {card.reading}
                </span>
                <span className="mt-0.5 line-clamp-2 text-[14px] text-muted sm:hidden">{card.gloss}</span>
              </td>
              <td className={cn(cell, "hidden sm:table-cell")}>
                <span className="line-clamp-2">{card.gloss}</span>
              </td>
              <td className={cn(cell, "text-muted", deckColumn)}>
                <span
                  lang={isJapanese(card.source.title) ? "ja" : undefined}
                  className={cn("line-clamp-2", isJapanese(card.source.title) && "font-jp")}
                >
                  {card.source.title || card.source.url}
                </span>
              </td>
              <td className={cn(cell, "text-right text-muted tabular-nums")}>{dueLabel(card, now)}</td>
              <td className={cn(cell, "pt-[19px]")}>
                <FlagMarker flag={card.flag} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
