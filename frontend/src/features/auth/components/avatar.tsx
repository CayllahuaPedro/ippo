import { cn } from "@/lib/cn";
import type { Account } from "../types";

export function Avatar({ account, className }: { account: Account; className?: string }) {
  const shape = cn("flex-none rounded-[6px]", className);

  if (account.image) {
    return (
      <img
        src={account.image}
        alt=""
        referrerPolicy="no-referrer"
        className={cn(shape, "object-cover")}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        shape,
        "flex items-center justify-center border border-hairline bg-wash text-[15px] font-medium text-ink",
      )}
    >
      {account.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
