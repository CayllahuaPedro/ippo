import Link from "next/link";
import { cn } from "@/lib/cn";
import type { MineState } from "../types";

const LABELS: Record<Exclude<MineState, "signed-out">, string> = {
  checking: "Añadir al mazo",
  idle: "Añadir al mazo",
  saving: "Adding…",
  mined: "In your deck",
  failed: "Could not save. Try again",
};

const base =
  "flex-1 rounded-[var(--radius-control)] border px-5 py-2.5 text-center text-[15px] whitespace-nowrap transition-colors";

export function MineButton({ state, onMine }: { state: MineState; onMine: () => void }) {
  if (state === "signed-out") {
    return (
      <Link href="/sign-in" className={cn(base, "border-accent bg-ground text-accent no-underline hover:bg-tint")}>
        Sign in to add cards
      </Link>
    );
  }

  const actionable = state === "idle" || state === "failed";

  return (
    <button
      type="button"
      onClick={onMine}
      disabled={!actionable}
      aria-busy={state === "checking" || state === "saving"}
      className={cn(
        base,
        state === "failed" && "cursor-pointer border-accent bg-ground text-accent hover:bg-tint",
        state === "idle" && "cursor-pointer border-accent bg-accent text-on-accent hover:bg-accent-hover",
        (state === "checking" || state === "saving") && "cursor-default border-accent bg-accent text-on-accent opacity-70",
        state === "mined" && "cursor-default border-hairline bg-wash text-muted",
      )}
    >
      {LABELS[state]}
    </button>
  );
}
