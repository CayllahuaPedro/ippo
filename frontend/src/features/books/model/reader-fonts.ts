import type { ReaderFont } from "@/features/reader";

/** The variables are defined by the faces loaded for the reader page; each
 *  stack falls back to a system face of the same style while they arrive. */
export const readerFontStack: Record<ReaderFont, string> = {
  gothic: 'var(--font-zen-kaku), "Hiragino Sans", "Noto Sans JP", sans-serif',
  mincho: 'var(--font-shippori-mincho), "Hiragino Mincho ProN", "Yu Mincho", serif',
  rounded: 'var(--font-zen-maru), "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif',
  textbook: 'var(--font-klee-one), "UD Digi Kyokasho N-R", "Yu Kyokasho", "Hiragino Sans", sans-serif',
};
