import type { ContentKind } from "../types";

export type KindFilter<K extends string = ContentKind> = K | "all";

export function matchesFilter<K extends string = ContentKind>(
  kind: K,
  filter: KindFilter<K>,
): boolean {
  return filter === "all" || filter === kind;
}
