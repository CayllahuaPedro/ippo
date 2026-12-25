"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { axisTop, dayLabel, totalOf } from "../model/stats";
import type { DayCount } from "../types";
import { ChartFrame } from "./chart-frame";
import { DayTable } from "./day-table";

const cards = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "card" : "cards"}`;
const TICKS = [0, 7, 14, 21, 28];
const tickLabel = (day: number) => (day === 0 ? "Today" : `+${day}d`);

export function DueForecast({ days }: { days: DayCount[] }) {
  const [pointed, setPointed] = useState<number | null>(null);
  const top = axisTop(Math.max(0, ...days.map((day) => day.count)));
  const day = pointed === null ? undefined : days[pointed];

  return (
    <ChartFrame
      title="Coming up"
      readout={
        day
          ? `${pointed === 0 ? "Today, with overdue cards" : dayLabel(day.date)}: ${cards(day.count)}`
          : `${cards(totalOf(days))} due in the next ${days.length} days, not counting new ones`
      }
      table={<DayTable label="Cards due per day" unit="Cards due" days={days} />}
    >
      <div role="img" aria-label={`Cards due per day over the next ${days.length} days`} className="flex gap-3">
        <div className="flex h-[160px] w-7 flex-none flex-col justify-between text-right text-[13px] leading-none text-muted tabular-nums">
          {[top, top / 2, 0].map((tick) => (
            <span key={tick} className="-my-1.5">
              {tick.toLocaleString("en-US")}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-[160px]" onPointerLeave={() => setPointed(null)}>
            {["top-0", "top-1/2", "bottom-0"].map((line) => (
              <span key={line} className={cn("absolute inset-x-0 border-t border-hairline", line)} />
            ))}
            <div className="absolute inset-0 flex">
              {days.map(({ date, count }, i) => (
                <div
                  key={date}
                  onPointerEnter={() => setPointed(i)}
                  className={cn("flex h-full min-w-0 flex-1 items-end justify-center px-px", i === pointed && "bg-wash")}
                >
                  <span
                    className="w-full max-w-6 rounded-t-[4px] bg-ink"
                    style={{ height: `${(count / top) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="relative mt-2 h-5 text-[13px] text-muted tabular-nums">
            {TICKS.map((tick) => (
              <span
                key={tick}
                className={cn("absolute whitespace-nowrap", tick > 0 && "-translate-x-1/2")}
                style={{ left: tick === 0 ? 0 : `${((tick + 0.5) / days.length) * 100}%` }}
              >
                {tickLabel(tick)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </ChartFrame>
  );
}
