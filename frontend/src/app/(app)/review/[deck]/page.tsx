import { ALL_DECKS, DeckOverview, ReviewSession } from "@/features/review";

export default async function DeckPage({ params }: { params: Promise<{ deck: string }> }) {
  const { deck } = await params;
  return deck === ALL_DECKS ? <ReviewSession deck={deck} /> : <DeckOverview deck={deck} />;
}
