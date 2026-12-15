import { useRef } from "react";
import { cn } from "@/lib/cn";
import type { LoaderView } from "../model/reader-loader";

type LoaderPanelProps = {
  view: LoaderView;
  visible: boolean;
};

const NOTE = "You can start reading now. Words become clickable as they are ready.";

export function LoaderPanel({ view, visible }: LoaderPanelProps) {
  const last = useRef(view);
  if (view.status === "loading") last.current = view;
  const shown = view.status === "loading" ? view : { ...last.current, fraction: 1 };
  const percent = shown.fraction === null ? null : Math.floor(shown.fraction * 100);

  return (
    <div
      aria-hidden={!visible}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
        visible ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        <div className="flex flex-col gap-2.5 rounded-[var(--radius-panel)] border border-hairline bg-wash px-4 py-3.5 sm:px-5">
          <div role="status" aria-live="polite" className="flex items-baseline justify-between gap-4">
            <span className="text-[15px] font-medium">{shown.label}</span>
            {percent === null ? null : <span className="text-[15px] tabular-nums">{percent}%</span>}
          </div>
          <div
            role="progressbar"
            aria-label={shown.label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
            className="relative h-1.5 overflow-hidden rounded-full bg-track"
          >
            {percent === null ? (
              <span className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-accent motion-safe:animate-[indeterminate_1.4s_ease-in-out_infinite]" />
            ) : (
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-300 ease-out"
                style={{ width: `${percent}%` }}
              />
            )}
          </div>
          <p className="m-0 text-[14px] text-muted">
            {shown.firstTime ? `Only the first time: the dictionary is saved on this device. ${NOTE}` : NOTE}
          </p>
        </div>
      </div>
    </div>
  );
}
