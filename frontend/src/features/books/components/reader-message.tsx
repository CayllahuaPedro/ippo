import Link from "next/link";

type ReaderMessageProps = {
  japanese: string;
  title: string;
  children: React.ReactNode;
};

export function ReaderMessage({ japanese, title, children }: ReaderMessageProps) {
  return (
    <div className="mx-auto w-full max-w-[960px] px-4 pt-8 pb-28 sm:px-8 lg:px-12 lg:pt-12">
      <section className="flex flex-col items-start gap-4 rounded-[var(--radius-panel)] border border-hairline bg-ground px-6 py-10 sm:px-10 sm:py-12">
        <p lang="ja" className="font-jp text-[40px] leading-[1.1] font-medium tracking-[0.01em]">
          {japanese}
        </p>
        <h1 className="text-[22px] leading-[1.25] font-medium">{title}</h1>
        <p className="max-w-[52ch] text-[16px] leading-[1.55] text-muted">{children}</p>
        <Link
          href="/reader"
          className="mt-4 rounded-[var(--radius-control)] border border-accent bg-ground px-5 py-2.5 text-[15px] text-accent no-underline transition-colors hover:bg-tint"
        >
          Back to the library
        </Link>
      </section>
    </div>
  );
}
