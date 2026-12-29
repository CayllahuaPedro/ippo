import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { DeckSummary } from "../types";

const ALL = "all";

type DeckSelectProps = {
  decks: DeckSummary[];
  value: string | null;
  onChange: (deck: string | null) => void;
  className?: string;
};

export function DeckSelect({ decks, value, onChange, className }: DeckSelectProps) {
  return (
    <Select value={value ?? ALL} onValueChange={(next) => onChange(next === ALL ? null : next)}>
      <SelectTrigger aria-label="Deck" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All decks</SelectItem>
        {decks.map(({ id, title }) => (
          <SelectItem key={id} value={id}>
            {title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
