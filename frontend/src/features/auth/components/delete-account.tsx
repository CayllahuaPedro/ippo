"use client";

import { useState } from "react";
import { useDeleteAccount } from "../hooks/use-delete-account";

const quiet =
  "cursor-pointer rounded-[var(--radius-control)] px-3 py-2 text-[14px] text-muted transition-colors hover:bg-wash hover:text-ink";

const notice =
  "rounded-[var(--radius-control)] border border-hairline bg-wash px-4 py-3 text-[14px] leading-[1.5] text-ink";

export function DeleteAccount({ signOut }: { signOut: () => Promise<void> }) {
  const { status, deleteAccount } = useDeleteAccount();
  const [confirming, setConfirming] = useState(false);

  if (status === "needs-fresh-sign-in") {
    return (
      <div className="flex flex-col gap-3">
        <p role="alert" className={notice}>
          To keep your account safe, sign in again before you delete it. Your data is untouched.
        </p>
        <button type="button" onClick={signOut} className={quiet}>
          Sign in again
        </button>
      </div>
    );
  }

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={quiet}>
        Delete account
      </button>
    );
  }

  return (
    <div role="group" aria-label="Delete account?" className="flex flex-col gap-3">
      <p className="m-0 text-[14px] leading-[1.5] text-ink">
        This deletes your account, your cards and your review history from Ippo&apos;s server. It can&apos;t be
        undone. Books stay on this device until you remove them.
      </p>
      {status === "failed" ? (
        <p role="alert" className={notice}>
          Couldn&apos;t delete your account. Check your connection and try again.
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => setConfirming(false)} className={quiet}>
          Cancel
        </button>
        <button
          type="button"
          onClick={deleteAccount}
          disabled={status === "deleting"}
          className="cursor-pointer rounded-[var(--radius-control)] bg-accent px-3.5 py-2 text-[14px] text-on-accent transition-colors hover:bg-accent-hover disabled:cursor-default disabled:opacity-60"
        >
          {status === "deleting" ? "Deleting…" : "Delete my account"}
        </button>
      </div>
    </div>
  );
}
