// Pure helpers for the date-and-time wheel (src/components/ui/date-time-wheel.tsx). Everything works
// on the same "YYYY-MM-DD" / "HH:mm" campus-time strings as quick-dates.ts, so no time zone maths.
import { addDays, joinLocal, splitLocal, weekdayOf } from "./quick-dates";

export interface WheelOption {
  value: string;
  label: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Today", "Tomorrow", "Wed 3 Dec", or "Wed 3 Dec 2027" outside today's year. */
export function dayLabel(ymd: string, today: string): string {
  if (ymd === today) return "Today";
  if (ymd === addDays(today, 1)) return "Tomorrow";
  if (ymd === addDays(today, -1)) return "Yesterday";
  const [y, m, d] = ymd.split("-").map(Number);
  const base = `${WEEKDAYS[weekdayOf(ymd)]} ${d} ${MONTHS[m - 1]}`;
  return y === Number(today.slice(0, 4)) ? base : `${base} ${y}`;
}

/** Whole days from `a` to `b` ("YYYY-MM-DD"). */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * The days the date wheel offers: today to `maxYmd` (default a year ahead), stretched to include
 * `valueYmd` when it sits outside (an event being edited after it happened, say). Capped at 800 days.
 */
export function dayOptions(today: string, valueYmd: string, maxYmd?: string): WheelOption[] {
  let start = today;
  let end = maxYmd && maxYmd >= today ? maxYmd : addDays(today, 365);
  if (valueYmd && valueYmd < start) start = valueYmd;
  if (valueYmd && valueYmd > end) end = valueYmd;
  const count = Math.min(800, daysBetween(start, end) + 1);
  return Array.from({ length: count }, (_, i) => {
    const ymd = addDays(start, i);
    return { value: ymd, label: dayLabel(ymd, today) };
  });
}

export const HOUR_OPTIONS: WheelOption[] = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }));
export const MERIDIEM_OPTIONS: WheelOption[] = [
  { value: "am", label: "am" },
  { value: "pm", label: "pm" },
];

/** Minutes in 5-minute steps, plus the current minute when it isn't on a step (so an old value still shows). */
export function minuteOptions(current?: string): WheelOption[] {
  const mins = Array.from({ length: 12 }, (_, i) => i * 5);
  const c = Number(current);
  if (current && /^\d{2}$/.test(current) && c < 60 && !mins.includes(c)) mins.push(c);
  return mins.sort((a, b) => a - b).map((m) => ({ value: String(m).padStart(2, "0"), label: String(m).padStart(2, "0") }));
}

export interface TimeParts {
  ymd: string;
  hour12: string; // "1".."12"
  minute: string; // "00".."59"
  meridiem: "am" | "pm";
}

/** Splits a "YYYY-MM-DDTHH:mm" value into wheel positions; null when it isn't one. */
export function toParts(value: string): TimeParts | null {
  const { ymd, time } = splitLocal(value);
  if (!ymd) return null;
  const [h, m] = time.split(":");
  const h24 = Number(h);
  return { ymd, hour12: String(h24 % 12 || 12), minute: m, meridiem: h24 >= 12 ? "pm" : "am" };
}

/** Joins wheel positions back into "YYYY-MM-DDTHH:mm". */
export function fromParts(p: TimeParts): string {
  const h24 = (Number(p.hour12) % 12) + (p.meridiem === "pm" ? 12 : 0);
  return joinLocal(p.ymd, `${String(h24).padStart(2, "0")}:${p.minute}`);
}
