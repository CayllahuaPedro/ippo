"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { laterResources, startHereSteps } from "../model/start-here";
import { type KindFilter, matchesFilter } from "../model/shelves";
import type { ResourceKind } from "../types";
import { ResourceCard, ResourceRow } from "./resource-card";

const filters: { value: KindFilter<ResourceKind>; label: string }[] = [
  { value: "all", label: "All" },
  { value: "video", label: "Video" },
  { value: "book", label: "Book" },
  { value: "audio", label: "Audio" },
  { value: "article", label: "Article" },
];

const empty = "Nothing of this kind here yet.";

export function StartHere() {
  const [filter, setFilter] = useState<KindFilter<ResourceKind>>("all");
  const steps = startHereSteps
    .map((resource, index) => ({ resource, step: index + 1 }))
    .filter(({ resource }) => matchesFilter(resource.kind, filter));
  const later = laterResources.filter((resource) => matchesFilter(resource.kind, filter));

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-5 border-b border-hairline pb-8 sm:flex-row sm:flex-wrap sm:items-end sm:gap-8">
        <div className="min-w-0 flex-1">
          <h1 className="text-[32px] leading-tight font-medium tracking-[-0.01em] sm:text-[40px]">
            Start here
          </h1>
          <p className="mt-3 max-w-[60ch] text-[16px] text-muted">
            Free videos, books and audio for learning Japanese from zero, in the order we would
            try them. Each one lives on its own site, so Ippo links out to it; the free books open
            there as PDFs, since Ippo&apos;s reader takes EPUB and TXT. Once Ippo knows your
            vocabulary, Discover will forecast how much of each text you will understand.
          </p>
        </div>
        <Segmented
          label="Content type"
          size="sm"
          value={filter}
          options={filters}
          onChange={setFilter}
        />
      </div>

      <section aria-labelledby="first-steps" className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h2 id="first-steps" className="text-[22px] leading-tight font-medium">
            Your first steps
          </h2>
          <p className="max-w-[60ch] text-[15px] text-muted">
            Start with listening, then read your first picture books, then add lessons and a
            podcast.
          </p>
        </header>
        {steps.length === 0 ? (
          <p className="text-[15px] text-faint">{empty}</p>
        ) : (
          <ol
            aria-label="Steps"
            className="m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 lg:grid-cols-3"
          >
            {steps.map(({ resource, step }) => (
              <ResourceCard key={resource.id} resource={resource} step={step} />
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="more-later" className="flex flex-col gap-2">
        <header className="flex flex-col gap-1">
          <h2 id="more-later" className="text-[22px] leading-tight font-medium">
            More when you&apos;re ready
          </h2>
          <p className="max-w-[60ch] text-[15px] text-muted">
            For after the first few weeks, in no particular order.
          </p>
        </header>
        {later.length === 0 ? (
          <p className="pt-4 text-[15px] text-faint">{empty}</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {later.map((resource) => (
              <ResourceRow key={resource.id} resource={resource} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
