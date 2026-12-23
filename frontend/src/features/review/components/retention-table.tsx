import { both, percent } from "../model/stats";
import type { Recall, Retention } from "../types";

const WINDOWS: Record<number, string> = { 7: "Last 7 days", 30: "Last 30 days", 365: "Last year" };

function RecallCell({ recall }: { recall: Recall }) {
  const share = percent(recall);
  return (
    <td className="py-3.5 pr-4 text-right align-top tabular-nums last:pr-0">
      <span className={share ? "block text-[17px] font-medium" : "block text-[17px] text-faint"}>{share ?? "–"}</span>
      {share ? (
        <span className="text-[13px] text-muted">
          {recall.passed} of {recall.total}
        </span>
      ) : (
        <span className="sr-only">No reviews</span>
      )}
    </td>
  );
}

export function RetentionTable({ retention }: { retention: Retention[] }) {
  return (
    <section aria-label="True retention" className="flex flex-col gap-4 border-t border-hairline pt-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] leading-[1.25] font-medium">True retention</h2>
        <p className="max-w-[60ch] text-[15px] text-muted">
          How often you remembered a card that had already left learning. A card is mature once its interval
          reaches 21 days.
        </p>
      </div>
      <table aria-label="True retention" className="w-full border-collapse text-left">
        <thead>
          <tr className="text-[14px] text-muted">
            <th scope="col" className="pb-2 font-normal">
              <span className="sr-only">Period</span>
            </th>
            {["Young", "Mature", "All"].map((group) => (
              <th key={group} scope="col" className="pr-4 pb-2 text-right font-normal last:pr-0">
                {group}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {retention.map(({ days, young, mature }) => (
            <tr key={days} className="border-t border-hairline">
              <th scope="row" className="py-3.5 pr-4 align-top text-[15px] leading-[1.7] font-normal">
                {WINDOWS[days] ?? `Last ${days} days`}
              </th>
              <RecallCell recall={young} />
              <RecallCell recall={mature} />
              <RecallCell recall={both(young, mature)} />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
