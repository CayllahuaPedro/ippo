export type ProgressPoint = { chapter: number; charsIntoChapter: number };

export function readingProgress(chapterLengths: number[], { chapter, charsIntoChapter }: ProgressPoint): number {
  const total = chapterLengths.reduce((sum, length) => sum + length, 0);
  if (total === 0) return 0;
  const before = chapterLengths.slice(0, chapter).reduce((sum, length) => sum + length, 0);
  return Math.min(1, Math.max(0, (before + charsIntoChapter) / total));
}
