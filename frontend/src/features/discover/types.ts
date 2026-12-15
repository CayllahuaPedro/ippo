import type { Forecast } from "@/lib/types";

/** What Discover ranks and shelves. */

export type ContentKind = "video" | "article" | "book";

export type Recommendation = {
  id: string;
  kind: ContentKind;
  /** Free-text extent: "4 min", "800 chars", "Vol. 1". */
  extent: string;
  japaneseTitle: string;
  source: string;
  /** Expected personal comprehension; `null` when the model abstains. */
  forecast: Forecast | null;
  note: string;
  imageDescription: string;
};

export type LockedRecommendation = {
  id: string;
  japaneseTitle: string;
  expectedComprehension: number;
};

export type ResourceKind = "video" | "book" | "audio" | "article";

export type StartHereResource = {
  id: string;
  kind: ResourceKind;
  title: string;
  japaneseTitle?: string;
  url: string;
  creator: string;
  /** The level in the source's own words. */
  level: string;
  note: string;
  downloadable?: "PDF" | "PDF + audio";
  status?: "archived" | "partly paid";
};
