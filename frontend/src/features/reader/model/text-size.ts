import type { TextSize } from "../types";

export const TEXT_SIZES: readonly TextSize[] = [16, 18, 20, 23, 26, 30];

export const DEFAULT_TEXT_SIZE: TextSize = 23;

export function isTextSize(value: unknown): value is TextSize {
  return TEXT_SIZES.includes(value as TextSize);
}

/** Every layout keeps its own phone and desktop sizes; the choice multiplies them. */
export function textScale(size: TextSize): number {
  return size / DEFAULT_TEXT_SIZE;
}

export function textSizeStep(size: TextSize): number {
  return TEXT_SIZES.indexOf(size) + 1;
}

export function stepTextSize(size: TextSize, direction: 1 | -1): TextSize {
  const index = TEXT_SIZES.indexOf(size) + direction;
  return TEXT_SIZES[Math.min(Math.max(index, 0), TEXT_SIZES.length - 1)];
}
