import { dayLabel } from "../model/stats";
import type { DayCount } from "../types";

export function DayTable({ label, unit, days }: { label: string; unit: string; days: DayCount[] }) {
  return (
    <table aria-label={label} className="w-full max-w-xs border-collapse text-left tabular-nums">
      <thead>
        <tr>
          <th scope="col" className="py-1.5 font-normal">
            Day
          </th>
          <th scope="col" className="py-1.5 text-right font-normal">
            {unit}
          </th>
        </tr>
      </thead>
      <tbody>
        {days.map(({ date, count }) => (
          <tr key={date} className="border-t border-hairline">
            <td className="py-1.5">{dayLabel(date)}</td>
            <td className="py-1.5 text-right text-ink">{count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
