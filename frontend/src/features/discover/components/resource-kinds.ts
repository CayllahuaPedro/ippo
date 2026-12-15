import type { ComponentType } from "react";
import { IconArticle, IconAudio, IconBook, IconVideo } from "@/components/ui/icons";
import type { ResourceKind } from "../types";

export const resourceKinds: Record<
  ResourceKind,
  { label: string; Icon: ComponentType<{ className?: string }> }
> = {
  video: { label: "Video", Icon: IconVideo },
  book: { label: "Book", Icon: IconBook },
  audio: { label: "Audio", Icon: IconAudio },
  article: { label: "Article", Icon: IconArticle },
};
