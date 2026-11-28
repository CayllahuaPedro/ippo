import Link from "next/link";
import { IppoMark } from "@/components/ui/ippo-mark";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { SignInPanel } from "@/features/auth";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-svh flex-col bg-ground text-ink">
      <header className="flex h-[var(--header-h)] flex-none items-center justify-between px-4 sm:px-8 lg:px-12">
        <Link
          href="/"
          aria-label="Ippo"
          className="flex items-center gap-2 text-[19px] font-medium text-ink no-underline"
        >
          <IppoMark className="size-6" />
          Ippo
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 pb-[calc(var(--header-h)+24px)] pt-6 sm:px-8">
        <div className="w-full max-w-[440px]">
          <SignInPanel error={typeof error === "string" ? error : undefined} />
        </div>
      </main>
    </div>
  );
}
