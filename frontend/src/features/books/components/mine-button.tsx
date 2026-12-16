import Link from "next/link";
import { useId } from "react";
import { IconCheck, IconPlus } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import type { MineState } from "../types";

const LABELS: Record<Exclude<MineState, "signed-out">, string> = {
  checking: "Add to deck",
  idle: "Add to deck",
  saving: "Adding…",
  mined: "In your deck",
  failed: "Could not save. Try again",
};

const HINT = "Saves this word with the sentence you are reading";

const base =
  "inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border px-5 py-2.5 text-center text-[15px] whitespace-nowrap transition-colors";

export function MineButton({ state, onMine }: { state: MineState; onMine: () => void }) {
  const hintId = useId();

  if (state === "signed-out") {
    return (
      <Link href="/sign-in" className={cn(base, "border-accent bg-ground text-accent no-underline hover:bg-tint")}>
        Sign in to add cards
      </Link>
    );
  }

  const actionable = state === "idle" || state === "failed";
  const Icon = state === "mined" ? IconCheck : IconPlus;

  return (
    <>
      <button
        type="button"
        onClick={onMine}
        disabled={!actionable}
        aria-busy={state === "checking" || state === "saving"}
        aria-describedby={hintId}
        title={HINT}
        className={cn(
          base,
          state === "failed" && "cursor-pointer border-accent bg-ground text-accent hover:bg-tint",
          state === "idle" && "cursor-pointer border-accent bg-accent text-on-accent hover:bg-accent-hover",
          (state === "checking" || state === "saving") && "cursor-default border-accent bg-accent text-on-accent opacity-70",
          state === "mined" && "cursor-default border-hairline bg-wash text-muted",
        )}
      >
        <Icon className="h-[18px] w-[18px] flex-none" />
        {LABELS[state]}
      </button>
      <span id={hintId} className="sr-only">
        {HINT}
      </span>
    </>
  );
}
