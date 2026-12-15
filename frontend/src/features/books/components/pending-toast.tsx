import { cn } from "@/lib/cn";

type PendingToastProps = {
  message: string;
  shown: boolean;
};

export function PendingToast({ message, shown }: PendingToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+1.25rem)] z-30 flex justify-center px-4"
    >
      {shown ? (
        <p className="m-0 flex items-center gap-2.5 rounded-[var(--radius-panel)] border border-hairline bg-ground px-4 py-2.5 text-[14px] shadow-float motion-safe:animate-[toast-in_0.18s_ease-out]">
          <span
            aria-hidden
            className={cn(
              "h-2 w-2 flex-none rounded-full bg-accent",
              "motion-safe:animate-[thinking_1.2s_ease-in-out_infinite]",
            )}
          />
          {message}
        </p>
      ) : null}
    </div>
  );
}
