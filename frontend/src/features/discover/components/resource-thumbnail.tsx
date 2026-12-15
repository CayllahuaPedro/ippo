"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { thumbnailFit } from "../model/start-here";
import type { StartHereResource } from "../types";
import { resourceKinds } from "./resource-kinds";

type ResourceThumbnailProps = {
  resource: Pick<StartHereResource, "kind" | "thumbnail">;
  sizes: string;
  className?: string;
  iconClassName?: string;
};

export function ResourceThumbnail({
  resource: { kind, thumbnail },
  sizes,
  className,
  iconClassName = "size-7",
}: ResourceThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const { Icon } = resourceKinds[kind];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[var(--radius-control)] border border-hairline bg-wash",
        className,
      )}
    >
      {thumbnail && !failed ? (
        <Image
          src={thumbnail.src}
          alt=""
          fill
          sizes={sizes}
          onError={() => setFailed(true)}
          className={thumbnailFit(thumbnail) === "cover" ? "object-cover" : "object-contain"}
        />
      ) : (
        <div data-thumbnail="fallback" className="flex size-full items-center justify-center text-faint">
          <Icon className={iconClassName} />
        </div>
      )}
    </div>
  );
}
