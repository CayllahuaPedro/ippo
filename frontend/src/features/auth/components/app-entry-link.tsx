"use client";

import Link from "next/link";
import { useAccount } from "../hooks/use-account";

type AppEntryLinkProps = { signIn: string; openApp: string };

export function AppEntryLink({ signIn, openApp }: AppEntryLinkProps) {
  const { status } = useAccount();
  if (status === "loading") return null;

  const signedIn = status === "signed-in";
  return (
    <Link
      href={signedIn ? "/review" : "/sign-in"}
      className="flex-none rounded-[var(--radius-control)] bg-accent px-3 py-2 text-[15px] text-on-accent no-underline transition-colors hover:bg-accent-hover sm:px-[18px]"
    >
      {signedIn ? openApp : signIn}
    </Link>
  );
}
