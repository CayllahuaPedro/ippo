"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { IconSignOut, IconUser } from "@/components/ui/icons";
import { useDismiss } from "@/hooks/use-dismiss";
import { useAccount } from "../hooks/use-account";
import { Avatar } from "./avatar";

export function AccountMenu() {
  const { status, account, signOut, signingOut } = useAccount();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useDismiss(root, open, (reason) => {
    setOpen(false);
    if (reason === "escape") trigger.current?.focus();
  });

  if (status === "loading") return null;

  if (!account) {
    return (
      <Link
        href="/sign-in"
        className="flex size-10 flex-none items-center justify-center rounded-[var(--radius-control)] text-[15px] text-muted no-underline transition-colors hover:bg-wash hover:text-accent sm:size-auto sm:px-1 sm:hover:bg-transparent sm:hover:text-ink"
      >
        <IconUser className="size-5 sm:hidden" />
        <span className="sr-only sm:not-sr-only">Sign in</span>
      </Link>
    );
  }

  async function handleSignOut() {
    await signOut();
    setOpen(false);
  }

  return (
    <div ref={root} className="relative flex-none">
      <button
        ref={trigger}
        type="button"
        aria-label={`Account: ${account.name}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex size-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] transition-colors hover:bg-wash aria-expanded:bg-wash"
      >
        <Avatar account={account} className="size-8" />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 max-w-[calc(100vw-32px)] rounded-[var(--radius-panel)] border border-hairline bg-ground shadow-float"
      >
        <div className="flex items-center gap-3 px-5 py-4">
          <Avatar account={account} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">{account.name}</p>
            <p className="truncate text-[14px] text-muted">{account.email}</p>
          </div>
        </div>
        <div className="border-t border-hairline p-2">
          <Link
            href="/sign-in"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-[15px] text-muted no-underline transition-colors hover:bg-wash hover:text-ink"
          >
            <IconUser className="size-5 flex-none" />
            Account settings
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] px-3 py-2 text-left text-[15px] text-muted transition-colors hover:bg-wash hover:text-ink disabled:cursor-default disabled:text-faint disabled:hover:bg-transparent"
          >
            <IconSignOut className="size-5 flex-none" />
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );
}
