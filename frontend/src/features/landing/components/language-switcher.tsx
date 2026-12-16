"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { homePaths, type LocalePaths } from "../model/paths";
import type { Locale } from "../types";

type LanguageSwitcherProps = { locale: Locale; label: string; hrefs?: LocalePaths };

const options: { locale: Locale; text: string }[] = [
  { locale: "en", text: "EN" },
  { locale: "es", text: "ES" },
];

export function LanguageSwitcher({ locale, label, hrefs = homePaths }: LanguageSwitcherProps) {
  return (
    <nav aria-label={label} className="flex items-center gap-3 text-[14px]">
      {options.map((option) => (
        <Link
          key={option.locale}
          href={hrefs[option.locale]}
          hrefLang={option.locale}
          aria-current={option.locale === locale ? "true" : undefined}
          onClick={(event) => {
            const plainClick =
              event.button === 0 &&
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey;
            if (!plainClick || !window.location.hash) return;
            event.preventDefault();
            window.location.assign(hrefs[option.locale] + window.location.hash);
          }}
          className={cn(
            "no-underline",
            option.locale === locale ? "text-ink" : "text-faint hover:text-ink",
          )}
        >
          {option.text}
        </Link>
      ))}
    </nav>
  );
}
