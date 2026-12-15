type SessionMessageProps = {
  japanese: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
};

export function SessionMessage({ japanese, title, children, actions }: SessionMessageProps) {
  return (
    <section className="flex flex-col items-start gap-4 rounded-[var(--radius-panel)] border border-hairline bg-ground px-6 py-10 sm:px-10 sm:py-12">
      <p lang="ja" className="font-jp text-[40px] leading-[1.1] font-medium tracking-[0.01em]">
        {japanese}
      </p>
      <h2 className="text-[22px] leading-[1.25] font-medium">{title}</h2>
      {children ? <div className="max-w-[52ch] text-[16px] leading-[1.55] text-muted">{children}</div> : null}
      {actions ? <div className="mt-4 flex flex-wrap items-center gap-3">{actions}</div> : null}
    </section>
  );
}
