import { type DictionaryEntry, tokenText, WordEntry } from "@/features/reader";
import type { Lookup } from "../hooks/use-lookup";
import type { LookupStatus } from "../hooks/use-word-entry";
import type { MineState } from "../types";
import { KnownButton } from "./known-button";
import { MineButton } from "./mine-button";
import { textAction } from "./secondary-action";

type LookUpViewProps = {
  lookup: Lookup;
  entry: DictionaryEntry | null;
  entryStatus: LookupStatus;
  mineState: MineState;
  onMine: () => void;
  onToggleKnown: () => void;
};

function Message({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div role="status" className="flex flex-col gap-1">
      <p className="m-0 text-[16px]">{children}</p>
      {note ? <p className="m-0 text-[15px] text-muted">{note}</p> : null}
    </div>
  );
}

function NoEntry({ text }: { text: string }) {
  return (
    <Message>
      No entry for <span lang="ja">「{text}」</span>.
    </Message>
  );
}

function Loading() {
  return <p className="m-0 text-[15px] text-muted">Looking it up…</p>;
}

export function LookUpView(props: LookUpViewProps) {
  const { lookup } = props;
  return (
    <>
      <Result {...props} />
      {lookup.only && lookup.kind !== "waiting" && lookup.kind !== "loading" ? (
        <button type="button" onClick={lookup.lookUpOnly} className={textAction}>
          Look up only <span lang="ja">「{lookup.only}」</span>
        </button>
      ) : null}
      {lookup.refined ? (
        <button type="button" onClick={lookup.back} className={textAction}>
          Back
        </button>
      ) : null}
    </>
  );
}

function Result({ lookup, entry, entryStatus, mineState, onMine, onToggleKnown }: LookUpViewProps) {
  switch (lookup.kind) {
    case "waiting":
      return (
        <Message note="Your text will open here when it is ready. You can translate it now.">
          The dictionary is still reading this page.
        </Message>
      );
    case "loading":
      return <Loading />;
    case "failed":
      return <Message note="Reload the page to try again.">The dictionary did not open.</Message>;
    case "none":
      return <NoEntry text={lookup.text} />;
    case "words":
      return (
        <>
          <p className="m-0 text-[15px] text-muted">No single entry for this text. These are its words.</p>
          <ul className="-mx-2.5 my-0 list-none p-0">
            {lookup.words.map((word) => (
              <li key={word.id}>
                <button
                  type="button"
                  lang="ja"
                  onClick={() => lookup.choose(word)}
                  className="flex w-full cursor-pointer items-baseline gap-2.5 rounded-[var(--radius-control)] px-2.5 py-2 text-left font-jp transition-colors hover:bg-wash pointer-coarse:min-h-11"
                >
                  <span className="text-[18px]">{tokenText(word)}</span>
                  {word.segments.some((segment) => segment.reading) ? (
                    <span className="text-[14px] text-muted">
                      {word.segments.map((segment) => segment.reading ?? segment.base).join("")}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    case "word":
      if (!entry) return entryStatus === "not-found" ? <NoEntry text={tokenText(lookup.token)} /> : <Loading />;
      return (
        <WordEntry
          entry={entry}
          actions={
            entry.name ? null : (
              <div className="flex flex-col gap-1.5">
                <MineButton state={mineState} onMine={onMine} />
                <KnownButton state={entry.state} onToggle={onToggleKnown} />
              </div>
            )
          }
        />
      );
  }
}
