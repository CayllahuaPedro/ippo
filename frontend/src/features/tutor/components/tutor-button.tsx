import { IconChat } from "@/components/ui/icons";

export function TutorButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed right-4 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+1rem)] z-10 flex min-h-[46px] cursor-pointer items-center gap-2 rounded-[var(--radius-panel)] border border-hairline bg-ground pr-4 pl-3.5 text-[15px] font-medium text-ink shadow-float transition-colors hover:bg-tint lg:right-6 lg:bottom-6"
    >
      <IconChat className="h-5 w-5 text-accent" />
      Tutor
    </button>
  );
}
