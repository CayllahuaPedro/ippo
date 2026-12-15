export function DropOverlay() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ground/85 p-4 backdrop-blur-[2px] motion-safe:animate-[veil-in_0.15s_ease-out]"
    >
      <div className="flex w-full max-w-[520px] flex-col items-center gap-2 rounded-[var(--radius-panel)] border-2 border-dashed border-accent bg-tint px-8 py-14 text-center">
        <p lang="ja" className="m-0 font-jp text-[40px] leading-none font-medium text-accent">
          本
        </p>
        <p className="m-0 mt-3 text-[20px] font-medium">Drop to add to your library</p>
        <p className="m-0 text-[15px] text-muted">EPUB or TXT. The file stays in this browser.</p>
      </div>
    </div>
  );
}
