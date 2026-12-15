import { BookReader } from "@/features/books";

export default async function BookPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  return <BookReader bookId={bookId} />;
}
