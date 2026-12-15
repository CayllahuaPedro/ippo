import { ReviewSession } from "@/features/review";

export default async function DeckReviewPage({ params }: { params: Promise<{ deck: string }> }) {
  const { deck } = await params;
  return <ReviewSession deck={deck} />;
}
