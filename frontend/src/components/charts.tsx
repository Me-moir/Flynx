"use client";

import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { num, peso } from "@/lib/format";
import type { MonthValue } from "@/lib/types";
import { cx } from "./ui";

// Chart colours. Every chart in FLYNX is a single series, drawn in the brand blue
// (validated: OKLCH lightness band, chroma floor and 3:1 contrast on white).
const SERIES = "#1f5fa8";
const SERIES_HOVER = "#2f72c1";
const GRID = "#e3e9ee";
const AXIS_TEXT = "#5f7089";

/** "₱1.2M", "₱450K", "₱800": compact peso amounts for axis ticks. */
export function compactPeso(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `₱${(value / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (abs >= 10_000) return `₱${Math.round(value / 1000)}K`;
  return peso(value);
}

const monthName = (key: string, style: "short" | "long" = "short") => {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-PH", { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
};

/**
 * A chart with its title, and a switch to show the same numbers as a table
 * (the table is the accessible twin of every chart).
 */
export function ChartFrame({
  title,
  description,
  table,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  table: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <figure className={cx("print-plain rounded-[var(--radius-panel)] border border-rule bg-surface", className)}>
      <figcaption className="flex items-start justify-between gap-3 border-b border-rule px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-bold">{title}</h2>
          {description && <p className="mt-0.5 text-[0.8125rem] text-ink-3">{description}</p>}
        </div>
        <button
          type="button"
          aria-pressed={asTable}
          onClick={() => setAsTable((t) => !t)}
          className="no-print shrink-0 rounded-[var(--radius-control)] border border-rule-strong px-2.5 py-1 text-[0.75rem] font-bold text-ink-2 hover:border-ink-3 hover:text-ink"
        >
          {asTable ? "Show chart" : "Show table"}
        </button>
      </figcaption>
      <div className="px-5 py-4">{asTable ? table : children}</div>
    </figure>
  );
}

function MonthTooltip({ active, payload, unit }: { active?: boolean; payload?: { payload: MonthValue }[]; unit: [string, string] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-[var(--radius-control)] border border-rule bg-surface px-3 py-2 text-sm shadow-[0_8px_24px_rgb(19_40_75/0.14)]">
      <p className="font-bold">{peso(d.value)}</p>
      <p className="text-[0.75rem] text-ink-3">
        {monthName(d.month, "long")}, {num(d.count)} {d.count === 1 ? unit[0] : unit[1]}
      </p>
    </div>
  );
}

/** Monthly peso totals as thin columns. Only the latest month carries a value label; the rest are on hover and in the table. */
export function MonthlyColumns({
  title,
  description,
  data,
  unit = ["payment", "payments"],
  loading,
}: {
  title: string;
  description?: ReactNode;
  data: MonthValue[];
  /** What `count` counts, singular and plural. */
  unit?: [string, string];
  loading?: boolean;
}) {
  const last = data.length - 1;
  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[0.75rem] text-ink-3">
          <th scope="col" className="border-b border-rule py-2 font-bold">
            Month
          </th>
          <th scope="col" className="border-b border-rule py-2 text-right font-bold">
            Amount
          </th>
          <th scope="col" className="border-b border-rule py-2 text-right font-bold">
            {unit[1][0].toUpperCase() + unit[1].slice(1)}
          </th>
        </tr>
      </thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.month}>
            <th scope="row" className="border-b border-rule/70 py-2 text-left font-normal">
              {monthName(d.month, "long")}
            </th>
            <td className="border-b border-rule/70 py-2 text-right tnum">{peso(d.value)}</td>
            <td className="border-b border-rule/70 py-2 text-right tnum">{num(d.count)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <ChartFrame title={title} description={description} table={table}>
      <div className={cx("h-[260px] transition-opacity", loading && "opacity-60")}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} strokeWidth={1} />
            <XAxis
              dataKey="month"
              tickFormatter={(m: string) => monthName(m)}
              tickLine={false}
              axisLine={{ stroke: "#b7c5d1" }}
              tick={{ fill: AXIS_TEXT, fontSize: 12 }}
              interval={0}
            />
            <YAxis
              tickFormatter={compactPeso}
              tickLine={false}
              axisLine={false}
              tick={{ fill: AXIS_TEXT, fontSize: 12 }}
              width={64}
              allowDecimals={false}
            />
            <Tooltip content={<MonthTooltip unit={unit} />} cursor={{ fill: "rgb(19 40 75 / 0.05)" }} isAnimationActive={false} />
            <Bar dataKey="value" name={title} fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={24} activeBar={{ fill: SERIES_HOVER }} isAnimationActive={false}>
              <LabelList
                dataKey="value"
                position="top"
                content={(props) => {
                  const { x, y, width, index, value } = props as { x?: number | string; y?: number | string; width?: number | string; index?: number; value?: number | string };
                  if (index !== last || value === undefined) return null;
                  return (
                    <text x={Number(x) + Number(width) / 2} y={Number(y) - 8} textAnchor="middle" fontSize={12} fontWeight={700} fill="#13284b">
                      {compactPeso(Number(value))}
                    </text>
                  );
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  /** Printed at the bar's tip. */
  display: string;
  /** Extra detail shown on hover and focus. */
  detail?: string;
}

/**
 * Horizontal bars, one per row, on a shared baseline (ranked or in their natural order).
 * One hue; the value sits at each bar's tip.
 */
export function HorizontalBars({ rows, max, emptyText = "No data yet." }: { rows: BarRow[]; max?: number; emptyText?: string }) {
  const top = max ?? Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-sm text-ink-3">{emptyText}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const pct = top > 0 ? Math.max(0, (r.value / top) * 100) : 0;
        return (
          <li
            key={r.key}
            tabIndex={r.detail ? 0 : undefined}
            className="group relative grid grid-cols-[minmax(6.5rem,9rem)_1fr] items-center gap-3 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue/30"
          >
            <span className="truncate text-sm text-ink-2">{r.label}</span>
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-3.5 rounded-r-[4px] transition-colors group-hover:brightness-125"
                style={{ width: `calc(${pct}% * 0.8)`, minWidth: r.value > 0 ? 3 : 0, background: SERIES }}
                aria-hidden
              />
              <span className="shrink-0 text-sm font-bold tnum">{r.display}</span>
            </span>
            {r.detail && (
              <span
                role="tooltip"
                className="pointer-events-none absolute -top-9 left-[9.5rem] z-10 hidden whitespace-nowrap rounded-[var(--radius-control)] border border-rule bg-surface px-2.5 py-1 text-[0.75rem] text-ink-2 shadow-[0_8px_24px_rgb(19_40_75/0.14)] group-hover:block group-focus-visible:block"
              >
                {r.detail}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
