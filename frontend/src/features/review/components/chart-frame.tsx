type ChartFrameProps = {
  title: string;
  /** Totals, or the day under the pointer. */
  readout: string;
  children: React.ReactNode;
  table: React.ReactNode;
};

export function ChartFrame({ title, readout, children, table }: ChartFrameProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 border-t border-hairline pt-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] leading-[1.25] font-medium">{title}</h2>
        <p className="text-[15px] text-muted tabular-nums">{readout}</p>
      </div>
      {children}
      <details className="text-[14px] text-muted">
        <summary className="w-fit cursor-pointer transition-colors hover:text-accent">Show as a table</summary>
        <div className="mt-3 max-h-72 overflow-y-auto">{table}</div>
      </details>
    </section>
  );
}
