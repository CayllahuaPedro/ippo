/** The tutor's place on a desktop: over the page, so the text never moves.
 *  On phones the same panel arrives in a sheet. */
export function TutorWindow({ children }: { children: React.ReactNode }) {
  return (
    <aside
      aria-label="Tutor"
      className="fixed right-6 bottom-6 z-30 flex h-[min(540px,calc(100svh-var(--header-h)-3rem))] w-[380px] flex-col rounded-[var(--radius-panel)] border border-hairline bg-ground px-[18px] pt-3 pb-[18px] text-ink shadow-float"
    >
      {children}
    </aside>
  );
}
