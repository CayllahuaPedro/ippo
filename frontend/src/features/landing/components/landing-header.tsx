import type { ReactNode } from "react";
import { IppoMark } from "@/components/ui/ippo-mark";
import type { LandingCopy, Locale } from "../types";
import { LanguageSwitcher } from "./language-switcher";

type LandingHeaderProps = {
  locale: Locale;
  copy: LandingCopy["switcher"];
  action?: ReactNode;
};

export function LandingHeader({ locale, copy, action }: LandingHeaderProps) {
  return (
    <header className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-4 sm:px-8 lg:px-12">
      <span className="flex items-center gap-2 text-[19px] font-medium text-ink">
        <IppoMark className="size-6" />
        Ippo
      </span>
      <div className="flex items-center gap-4">
        <LanguageSwitcher locale={locale} label={copy.label} />
        {action}
      </div>
    </header>
  );
}
