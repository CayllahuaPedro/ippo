"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { dayLabel, heatmapGrid, type Level, totalOf } from "../model/stats";
import type { DayCount } from "../types";
import { ChartFrame } from "./chart-frame";
import { DayTable } from "./day-table";

const CELL = 10;
const PITCH = 12;
const LEFT = 30;
const TOP = 18;

// One hue, ink, from the ground up: violet stays for what can be acted on.
const INK_SHARE: Record<Exclude<Level, 0>, number> = { 1: 34, 2: 55, 3: 77, 4: 100 };
const fillOf = (level: Level) =>
  level === 0 ? "var(--color-track)" : `color-mix(in oklab, var(--color-ink) ${INK_SHARE[level]}%, var(--color-ground))`;

const LEVELS: Level[] = [0, 1, 2, 3, 4];
const WEEKDAYS = [
  { row: 0, label: "Mon" },
  { row: 2, label: "Wed" },
  { row: 4, label: "Fri" },
];
const reviews = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "review" : "reviews"}`;

export function ReviewHeatmap({ days }: { days: DayCount[] }) {
  const { cells, months, weeks } = useMemo(() => heatmapGrid(days), [days]);
  const [pointed, setPointed] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const studied = days.filter((day) => day.count > 0);
  const day = pointed === null ? undefined : days[pointed];

  // On a phone the year doesn't fit: start at today, not a year ago.
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, []);

  const width = LEFT + weeks * PITCH;
  const height = TOP + 7 * PITCH;

  return (
    <ChartFrame
      title="Reviews"
      readout={
        day
          ? `${dayLabel(day.date)}: ${reviews(day.count)}`
          : `${reviews(totalOf(days))} in the last year, on ${studied.length} ${studied.length === 1 ? "day" : "days"}`
      }
      table={<DayTable label="Reviews per day" unit="Reviews" days={studied.toReversed()} />}
    >
      <div ref={scroller} className="overflow-x-auto pb-1">
        <svg
          role="img"
          aria-label="Reviews per day over the last year"
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full min-w-[664px]"
          onPointerLeave={() => setPointed(null)}
        >
          {months.map(({ week, label }) => (
            <text key={`${week}-${label}`} x={LEFT + week * PITCH} y={10} className="fill-muted text-[10px]">
              {label}
            </text>
          ))}
          {WEEKDAYS.map(({ row, label }) => (
            <text key={label} x={0} y={TOP + row * PITCH + 9} className="fill-muted text-[10px]">
              {label}
            </text>
          ))}
          {cells.map((cell, i) => (
            <g key={cell.date} onPointerEnter={() => setPointed(i)}>
              {/* The hit area fills the gaps, so the readout doesn't flicker between days. */}
              <rect
                x={LEFT + cell.week * PITCH - 1}
                y={TOP + cell.weekday * PITCH - 1}
                width={PITCH}
                height={PITCH}
                fill="transparent"
              />
              <rect
                x={LEFT + cell.week * PITCH}
                y={TOP + cell.weekday * PITCH}
                width={CELL}
                height={CELL}
                rx={2}
                style={{ fill: fillOf(cell.level) }}
                className={i === pointed ? "stroke-accent stroke-[1.5]" : undefined}
              />
            </g>
          ))}
        </svg>
      </div>
      <p aria-hidden className="flex items-center gap-1.5 text-[14px] text-muted">
        Fewer
        {LEVELS.map((level) => (
          <span key={level} className="size-3 rounded-[2px]" style={{ backgroundColor: fillOf(level) }} />
        ))}
        More
      </p>
    </ChartFrame>
  );
}
