"use client";

import { useMemo, useState } from "react";
import { Wheel, WHEEL_ROW } from "./ui/wheel";
import { addDays, weekdayOf } from "@/lib/quick-dates";
import { dayOptions } from "@/lib/wheel-time";
import { formatDate, fromLocalInput } from "@/lib/format";

/** The event-date filter: one tap for the usual spans, or a day picked on the drum. Sends `from` and `to` (both inclusive). */
export function DayFilter({ from: from0, to: to0, today }: { from: string; to: string; today: string }) {
  const [from, setFrom] = useState(from0);
  const [to, setTo] = useState(to0);
  const toSunday = (7 - weekdayOf(today)) % 7;
  const saturday = toSunday === 0 ? today : addDays(today, toSunday - 1);
  const spans = [
    { label: "Any day", from: "", to: "" },
    { label: "Today", from: today, to: today },
    { label: "This weekend", from: saturday, to: addDays(today, toSunday) },
    { label: "Next 7 days", from: today, to: addDays(today, 7) },
  ];
  const preset = spans.some((s) => s.from === from && s.to === to);
  const [picking, setPicking] = useState(!preset && from !== "" && from === to);
  const days = useMemo(() => dayOptions(today, from), [today, from]);
  const set = (a: string, b: string) => { setFrom(a); setTo(b); };
  const day = (ymd: string) => { const d = fromLocalInput(`${ymd}T12:00`); return d ? formatDate(d) : ""; };
  const chip = "chip-pop inline-flex h-11 items-center rounded-full border border-border bg-surface px-3.5 text-[14px] font-medium transition-[border-color,background-color] hover:border-control-hover aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink sm:h-9";
  return (
    <fieldset className="sm:col-span-2">
      <legend className="mb-2 text-sm font-medium">Event date</legend>
      {from && <input type="hidden" name="from" value={from} />}
      {to && <input type="hidden" name="to" value={to} />}
      <div className="flex flex-wrap gap-1.5">
        {spans.map((s) => (
          <button key={s.label} type="button" className={chip} aria-pressed={!picking && s.from === from && s.to === to} onClick={() => { setPicking(false); set(s.from, s.to); }}>{s.label}</button>
        ))}
        <button type="button" className={chip} aria-pressed={picking} onClick={() => { setPicking(true); const d = from || addDays(today, 1); set(d, d); }}>
          {picking && from ? day(from) : "Pick a day"}
        </button>
      </div>
      {!preset && !picking && from && <p className="mt-2 text-[13px] text-muted">{day(from)}{to && to !== from ? ` to ${day(to)}` : ""}</p>}
      {picking && (
        <>
          {/* The drum is for fingers and mice; keyboards and screen readers step a day at a time. */}
          <div aria-hidden className="wheel-in relative mt-3 max-w-xs rounded-[var(--radius-card)] border border-border bg-surface px-1">
            <div className="pointer-events-none absolute inset-x-1.5 rounded-[var(--radius-control)] bg-raised" style={{ top: WHEEL_ROW * 2, height: WHEEL_ROW }} />
            <Wheel options={days} value={from} onChange={(v) => set(v, v)} />
          </div>
          <div className="mt-2 flex gap-1.5">
            <button type="button" className={chip} disabled={from <= today} onClick={() => set(addDays(from, -1), addDays(from, -1))}>Day before</button>
            <button type="button" className={chip} onClick={() => set(addDays(from, 1), addDays(from, 1))}>Day after</button>
            <span role="status" className="sr-only">{day(from)}</span>
          </div>
        </>
      )}
    </fieldset>
  );
}
