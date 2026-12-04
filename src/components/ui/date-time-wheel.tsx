"use client";

import { useMemo } from "react";
import { Wheel, WHEEL_ROW } from "./wheel";
import { HOUR_OPTIONS, MERIDIEM_OPTIONS, dayOptions, fromParts, minuteOptions, toParts, type TimeParts } from "@/lib/wheel-time";

/**
 * Day, hour, minute and am/pm drums side by side over one highlight band, like the iOS picker.
 * Works on a complete "YYYY-MM-DDTHH:mm" campus-time value; the caller decides what an empty value
 * looks like and keeps the real labelled input (this is aria-hidden, see Wheel).
 */
export function DateTimeWheel({
  value,
  onChange,
  today,
  maxYmd,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Campus "YYYY-MM-DD" for today, from the caller so every drum agrees on it. */
  today: string;
  /** Last day the day drum offers. */
  maxYmd?: string;
}) {
  const parts = toParts(value);
  const ymd = parts?.ymd ?? "";
  const days = useMemo(() => dayOptions(today, ymd, maxYmd), [today, ymd, maxYmd]);
  const minute = parts?.minute ?? "00";
  const minutes = useMemo(() => minuteOptions(minute), [minute]);
  if (!parts) return null;
  const set = (patch: Partial<TimeParts>) => onChange(fromParts({ ...parts, ...patch }));

  return (
    <div aria-hidden className="wheel-in relative flex select-none rounded-[var(--radius-card)] border border-border bg-surface px-1">
      {/* The band the chosen row sits in. */}
      <div className="pointer-events-none absolute inset-x-1.5 rounded-[var(--radius-control)] bg-raised" style={{ top: WHEEL_ROW * 2, height: WHEEL_ROW }} />
      <Wheel className="min-w-0 flex-[1.7]" options={days} value={parts.ymd} onChange={(v) => set({ ymd: v })} />
      <Wheel className="w-12 flex-none" options={HOUR_OPTIONS} value={parts.hour12} onChange={(v) => set({ hour12: v })} />
      <Wheel className="w-12 flex-none" options={minutes} value={parts.minute} onChange={(v) => set({ minute: v })} />
      <Wheel className="w-14 flex-none" options={MERIDIEM_OPTIONS} value={parts.meridiem} onChange={(v) => set({ meridiem: v as "am" | "pm" })} />
    </div>
  );
}
