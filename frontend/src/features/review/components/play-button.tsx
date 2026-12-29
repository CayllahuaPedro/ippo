import { IconSpeaker } from "@/components/ui/icons";

type PlayButtonProps = { label: string; shortcut: string; onPlay: () => void };

export function PlayButton({ label, shortcut, onPlay }: PlayButtonProps) {
  return (
    <button
      type="button"
      onClick={onPlay}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={`${label} · ${shortcut}`}
      className="flex size-9 flex-none cursor-pointer items-center justify-center rounded-[var(--radius-control)] text-muted transition-colors hover:bg-wash hover:text-ink"
    >
      <IconSpeaker className="size-5" />
    </button>
  );
}
