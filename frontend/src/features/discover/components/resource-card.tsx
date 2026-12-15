import { IconExternal } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { resourceHost, resourceTags } from "../model/start-here";
import type { ResourceKind, StartHereResource } from "../types";
import { resourceKinds } from "./resource-kinds";
import { ResourceThumbnail } from "./resource-thumbnail";

const pdfNote = "Opens as a PDF in your browser. Ippo's reader opens EPUB and TXT.";

const cardFocus =
  "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent";

function Kind({ kind, className }: { kind: ResourceKind; className?: string }) {
  const { label, Icon } = resourceKinds[kind];
  return (
    <span className={cn("flex items-center gap-1.5 text-[15px] text-muted", className)}>
      <Icon className="size-5 flex-none" />
      {label}
    </span>
  );
}

function Tags({ resource }: { resource: StartHereResource }) {
  const tags = resourceTags(resource);
  if (tags.length === 0) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
      {tags.map((tag) => (
        <li
          key={tag}
          className="rounded-[4px] border border-hairline px-1.5 py-px text-[13px] leading-[1.4] text-muted"
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}

function ResourceLink({
  resource,
  className,
}: {
  resource: StartHereResource;
  className?: string;
}) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noreferrer"
      className={cn("after:absolute after:inset-0 focus-visible:outline-none", className)}
    >
      {resource.japaneseTitle ? (
        <span className="flex flex-col gap-1">
          <span lang="ja" className="font-jp text-[21px] leading-[1.4] font-medium">
            {resource.japaneseTitle}
          </span>
          <span className="text-[15px] text-muted">{resource.title}</span>
        </span>
      ) : (
        <span className="text-[19px] leading-[1.35] font-medium">{resource.title}</span>
      )}
      <span className="sr-only">, opens in a new tab</span>
    </a>
  );
}

function OpensOn({ url }: { url: string }) {
  return (
    <span className="flex items-center gap-1.5 text-[15px] text-accent group-hover:text-accent-hover">
      Open on {resourceHost(url)}
      <IconExternal className="size-4 flex-none" />
    </span>
  );
}

export function ResourceCard({ resource, step }: { resource: StartHereResource; step: number }) {
  return (
    <li
      className={cn(
        "group relative flex flex-col gap-5 rounded-[var(--radius-panel)] border border-hairline bg-ground p-5 transition-colors hover:border-accent",
        cardFocus,
      )}
    >
      <ResourceThumbnail
        resource={resource}
        sizes="(min-width: 1024px) 400px, (min-width: 768px) 50vw, 100vw"
        className="aspect-video"
      />

      <div className="flex items-start justify-between gap-4">
        <div className="flex items-baseline gap-4">
          <span aria-hidden className="text-[32px] leading-none font-medium text-ink tabular-nums">
            {step}
          </span>
          <Kind kind={resource.kind} />
        </div>
        <Tags resource={resource} />
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="m-0">
          <ResourceLink resource={resource} />
        </h3>
        <p className="text-[15px] text-muted">{resource.creator}</p>
      </div>

      <div className="flex flex-col gap-2 text-[15px]">
        <p>{resource.note}</p>
        {resource.kind === "book" && <p className="text-[14px] text-faint">{pdfNote}</p>}
      </div>

      <div className="mt-auto flex flex-col gap-3 border-t border-hairline pt-4">
        <p className="text-[15px] text-muted">{resource.level}</p>
        <OpensOn url={resource.url} />
      </div>
    </li>
  );
}

export function ResourceRow({ resource }: { resource: StartHereResource }) {
  return (
    <li
      className={cn(
        "group relative grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-3 border-b border-hairline py-5 md:grid-cols-[96px_minmax(0,1fr)_200px] md:gap-x-6",
        cardFocus,
      )}
    >
      <ResourceThumbnail
        resource={resource}
        sizes="96px"
        className="aspect-[4/3] self-start"
        iconClassName="size-6"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <Kind kind={resource.kind} />
        <h3 className="m-0">
          <ResourceLink resource={resource} className="transition-colors group-hover:text-accent" />
        </h3>
        <p className="text-[15px] text-muted">{resource.creator}</p>
        <p className="text-[15px]">{resource.note}</p>
        {resource.kind === "book" && <p className="text-[14px] text-faint">{pdfNote}</p>}
      </div>
      <div className="col-start-2 flex flex-col gap-2 md:col-start-auto md:items-end md:text-right">
        <p className="text-[15px] text-muted">{resource.level}</p>
        <Tags resource={resource} />
        <OpensOn url={resource.url} />
      </div>
    </li>
  );
}
