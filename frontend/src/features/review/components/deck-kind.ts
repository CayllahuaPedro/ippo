import { IconBook, IconGlobe, IconVideo } from "@/components/ui/icons";
import type { SourceKind } from "../types";

export const KIND_ICONS: Record<SourceKind, typeof IconBook> = {
  epub: IconBook,
  youtube: IconVideo,
  netflix: IconVideo,
  web: IconGlobe,
};

export const KIND_NAMES: Record<SourceKind, string> = {
  epub: "Book",
  youtube: "YouTube video",
  netflix: "Netflix title",
  web: "Web page",
};
