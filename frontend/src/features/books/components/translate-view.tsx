import Link from "next/link";
import { useCallback, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { waitText } from "@/lib/wait";
import type { TranslationView } from "../hooks/use-translation";
import { translateLanguages } from "../model/translate-languages";
import { GoogleBadge } from "./google-badge";
import { textAction } from "./secondary-action";

type TranslateViewProps = {
  translation: TranslationView;
  to: string;
  onTo: (language: string) => void;
  onRetry: () => void;
};

export function TranslateView({ translation, to, onTo, onRetry }: TranslateViewProps) {
  // On a phone this sits in a modal <dialog>, and nothing outside it can be reached.
  const [dialog, setDialog] = useState<HTMLElement | null>(null);
  const findDialog = useCallback((element: HTMLElement | null) => setDialog(element?.closest("dialog") ?? null), []);

  return (
    <div ref={findDialog} className="flex flex-col gap-4">
      <Result translation={translation} to={to} onRetry={onRetry} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-hairline pt-3">
        <Select value={to} onValueChange={onTo}>
          <SelectTrigger aria-label="Translate to" className="min-h-9 max-w-[150px] py-1 text-[14px] pointer-coarse:min-h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent container={dialog ?? undefined}>
            {translateLanguages.map(({ code, name }) => (
              <SelectItem key={code} value={code}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <GoogleBadge />
      </div>
    </div>
  );
}

function Result({ translation, to, onRetry }: Pick<TranslateViewProps, "translation" | "to" | "onRetry">) {
  switch (translation.kind) {
    case "loading":
      return (
        <p role="status" className="m-0 text-[15px] text-muted">
          Translating…
        </p>
      );
    case "done":
      return (
        <p lang={to} dir="auto" aria-live="polite" className="m-0 text-[16px] leading-[1.6]">
          {translation.text}
        </p>
      );
    case "signed-out":
      return (
        <div className="flex flex-col gap-1">
          <p className="m-0 text-[16px]">Sign in to translate.</p>
          <p className="m-0 text-[15px] text-muted">The dictionary works without an account.</p>
          <Link href="/sign-in" className={textAction}>
            Sign in
          </Link>
        </div>
      );
    case "limit":
      return (
        <p role="status" className="m-0 text-[16px]">
          You&apos;ve used today&apos;s 200 translations. You can translate again {waitText(translation.retryAfter)}.
        </p>
      );
    case "budget":
      return (
        <p role="status" className="m-0 text-[16px]">
          Translation is used up for today.
        </p>
      );
    case "failed":
      return (
        <div role="status" className="flex flex-col gap-1">
          <p className="m-0 text-[16px]">The translator is not answering.</p>
          <button type="button" onClick={onRetry} className={textAction}>
            Try again
          </button>
        </div>
      );
  }
}
