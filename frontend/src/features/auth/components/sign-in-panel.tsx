"use client";

import Link from "next/link";
import { IconSignOut } from "@/components/ui/icons";
import { useAccount } from "../hooks/use-account";
import { useGoogleSignIn } from "../hooks/use-google-sign-in";
import { signInErrorMessage } from "../model/sign-in-error";
import type { Account } from "../types";
import { Avatar } from "./avatar";
import { DeleteAccount } from "./delete-account";
import { GoogleMark } from "./google-mark";

const UNREACHABLE = "Couldn't reach the Ippo server. Check that the API is running, then try again.";

export function SignInPanel({ error }: { error?: string }) {
  const { account, signOut, signingOut } = useAccount();
  const signIn = useGoogleSignIn();

  return (
    <section
      aria-labelledby="sign-in-title"
      className="rounded-[var(--radius-panel)] border border-hairline bg-ground px-6 py-8 sm:px-10 sm:py-10"
    >
      {account ? (
        <SignedIn account={account} signOut={signOut} signingOut={signingOut} />
      ) : (
        <SignedOut
          problem={signIn.status === "failed" ? UNREACHABLE : signInErrorMessage(error)}
          redirecting={signIn.status === "redirecting"}
          onStart={signIn.start}
        />
      )}
    </section>
  );
}

function Title({ japanese, english }: { japanese: string; english: string }) {
  return (
    <h1 id="sign-in-title" className="flex flex-col gap-2">
      <span
        lang="ja"
        className="font-jp text-[40px] font-medium leading-[1.1] tracking-[0.01em] text-ink"
      >
        {japanese}
      </span>
      <span className="text-[20px] leading-[1.25] text-muted">{english}</span>
    </h1>
  );
}

function SignedOut({
  problem,
  redirecting,
  onStart,
}: {
  problem: string | null;
  redirecting: boolean;
  onStart: () => void;
}) {
  return (
    <>
      <Title japanese="ようこそ" english="Sign in to Ippo" />
      <p className="mt-5 text-[16px] leading-[1.55] text-muted">
        One account for the reader and for <span className="whitespace-nowrap">Ippo for Chrome</span>.
      </p>

      {problem && (
        <p
          role="alert"
          className="mt-6 rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[15px] leading-[1.5] text-ink"
        >
          {problem}
        </p>
      )}

      <button
        type="button"
        onClick={onStart}
        disabled={redirecting}
        className="mt-8 flex w-full cursor-pointer items-center justify-center gap-3 rounded-[var(--radius-control)] border border-accent bg-accent py-2 pl-2 pr-5 text-[15px] text-on-accent transition-colors hover:border-accent-hover hover:bg-accent-hover disabled:cursor-default disabled:border-hairline disabled:bg-wash disabled:text-muted"
      >
        <span className="flex size-7 items-center justify-center rounded-[6px] bg-white">
          <GoogleMark className="size-[18px]" />
        </span>
        {redirecting ? "Redirecting to Google…" : "Continue with Google"}
      </button>
    </>
  );
}

function SignedIn({
  account,
  signOut,
  signingOut,
}: {
  account: Account;
  signOut: () => Promise<void>;
  signingOut: boolean;
}) {
  return (
    <>
      <Title japanese="おかえりなさい" english="You're signed in" />

      <div className="mt-8 flex items-center gap-3 rounded-[var(--radius-control)] border border-hairline px-4 py-3">
        <Avatar account={account} className="size-10" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-medium text-ink">{account.name}</p>
          <p className="truncate text-[14px] text-muted">{account.email}</p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between">
        <Link
          href="/reader"
          className="flex items-center justify-center rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-[15px] text-on-accent no-underline transition-colors hover:bg-accent-hover"
        >
          Continue reading
        </Link>
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-[15px] text-muted transition-colors hover:bg-wash hover:text-ink disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
        >
          <IconSignOut className="size-5 flex-none" />
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
      </div>

      <div className="mt-8 border-t border-hairline pt-6">
        <DeleteAccount signOut={signOut} />
      </div>
    </>
  );
}
