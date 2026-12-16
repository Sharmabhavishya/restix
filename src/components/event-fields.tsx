"use client";

import { useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown, Music, PartyPopper, Sparkles, Trophy, Wine, Wrench } from "lucide-react";
import { Field, Input, describedBy } from "@/components/ui/field";
import { countdown, formatDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import { DateTimeWheel } from "@/components/ui/date-time-wheel";
import { QUICK_TIMES, joinLocal, plusHours, quickDays, splitLocal, tillLate } from "@/lib/quick-dates";

const chip =
  "chip-pop inline-flex h-10 cursor-pointer sm:h-9 items-center rounded-full border border-border bg-surface px-3.5 text-[14px] font-medium transition-[border-color,background-color,transform] " +
  "hover:border-control-hover active:scale-[0.97] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function Chip({ pressed, onClick, children }: { pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={chip} aria-pressed={pressed ?? false} onClick={onClick}>
      {children}
    </button>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A one-tap shortcut for a date-time field: what it says and the value it sets ("" clears it). */
export interface DateChip {
  label: string;
  value: string;
}

/**
 * A date-and-time field with one-tap shortcuts and an iOS-style wheel. The value is the same
 * "YYYY-MM-DDTHH:mm" text a datetime-local input holds, so the server contract doesn't change.
 * What people see is the date itself, big, over the wheel. The browser's own input is still there for
 * typing, keyboards and screen readers: it shows when it has focus.
 * `startValue` turns the shortcuts into end-time ones (+2 h, +3 h, till late); `chips` replaces
 * them outright.
 */
export function DateTimeQuick({
  id, name, label, value, onChange, error, hint, optional, startValue, chips, max,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  startValue?: string;
  chips?: DateChip[];
  /** Latest allowed value ("YYYY-MM-DDTHH:mm"); also where the wheel's days stop. */
  max?: string;
}) {
  const { ymd, time } = splitLocal(value);
  const isEnd = startValue !== undefined;
  const now = toLocalInput(new Date());
  const today = now.slice(0, 10);
  const inPast = !isEnd && Boolean(value) && value < now;
  const beforeStart = isEnd && Boolean(value) && Boolean(startValue) && value <= startValue!;
  const picked = fromLocalInput(value);
  const [open, setOpen] = useState(false);
  // Opening an empty field starts the wheel somewhere sensible instead of showing nothing.
  const firstValue = () => {
    if (chips) return chips.find((c) => c.value)?.value ?? max ?? now;
    if (isEnd) return startValue ? plusHours(startValue, 3) : joinLocal(today, "");
    return joinLocal(quickDays(today)[1]?.ymd ?? today, "");
  };
  const toggle = () => {
    if (!value) { onChange(firstValue()); setOpen(true); } else setOpen((o) => !o);
  };
  const pick = (v: string) => { onChange(v); if (v) setOpen(true); };

  return (
    <Field label={label} htmlFor={id} optional={optional} error={error ?? (beforeStart ? "That's before it starts." : undefined)} hint={inPast ? <span className="font-medium text-notice-ink">That date has already passed. Is that right?</span> : hint}>
      {/* Same box for both, so nothing moves when the typed input comes or goes. */}
      <div className="relative">
      <Input id={id} name={name} type="datetime-local" className="when-typed" value={value} max={max} onChange={(e) => onChange(e.target.value)} {...describedBy(id, error ?? (beforeStart ? "x" : undefined), Boolean(hint))} />
      {/* The face of the field. The input above carries the label and the value, so this is for pointers only. */}
      <button type="button" tabIndex={-1} aria-hidden onClick={toggle} className={`flex min-h-16 w-full items-center gap-3 rounded-[14px] border bg-surface px-3 py-2.5 text-left transition-[border-color,transform] active:scale-[0.99] ${error || beforeStart ? "border-negative" : open && picked ? "border-accent" : "border-control hover:border-control-hover"}`}>
        {picked ? (
          <>
            <span className="grid w-12 flex-none place-items-center rounded-[10px] bg-accent-soft py-1.5 leading-none text-accent-ink">
              <span className="num font-display text-[21px] font-extrabold tracking-[-0.03em]">{Number(ymd.slice(8))}</span>
              <span className="mt-0.5 text-[11px] font-semibold">{MONTHS[Number(ymd.slice(5, 7)) - 1]}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="num block text-[16px] leading-snug font-semibold">{formatDateTime(picked)}</span>
              <span className="block text-[13px] text-muted">{countdown(picked)}</span>
            </span>
          </>
        ) : (
          <>
            <span className="grid size-11 flex-none place-items-center rounded-[10px] bg-raised text-nav"><CalendarDays className="size-5" /></span>
            <span className="flex-1 text-[16px] text-muted">Pick a day and time</span>
          </>
        )}
        <ChevronDown className={`size-4 flex-none text-muted transition-transform duration-300 ${open && picked ? "rotate-180" : ""}`} />
      </button>
      </div>
      {picked && open && <DateTimeWheel value={value} onChange={onChange} today={today} maxYmd={max?.slice(0, 10)} />}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick picks">
        {chips ? (
          chips.map((c) => (
            <Chip key={c.label} pressed={value === c.value} onClick={() => pick(c.value)}>{c.label}</Chip>
          ))
        ) : isEnd ? (
          <>
            {[2, 3, 4].map((h) => (
              <Chip key={h} pressed={Boolean(startValue) && value === plusHours(startValue!, h)} onClick={() => pick(plusHours(startValue!, h))}>
                {h} hours later
              </Chip>
            ))}
            <Chip pressed={Boolean(startValue) && value === tillLate(startValue!)} onClick={() => pick(tillLate(startValue!))}>Till late</Chip>
          </>
        ) : (
          <>
            {quickDays(today).map((d) => (
              <Chip key={d.key} pressed={ymd === d.ymd} onClick={() => pick(joinLocal(d.ymd, time))}>{d.label}</Chip>
            ))}
            {ymd && QUICK_TIMES.map((t) => (
              <Chip key={t.time} pressed={time === t.time} onClick={() => pick(joinLocal(ymd, t.time))}>{t.label}</Chip>
            ))}
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{picked ? `${formatDateTime(picked)}, ${countdown(picked)}` : ""}</p>
    </Field>
  );
}

const KINDS = [
  ["fest", "Fest", Sparkles],
  ["concert", "Concert", Music],
  ["party", "Party", PartyPopper],
  ["prom", "Prom", Wine],
  ["workshop", "Workshop", Wrench],
  ["sports", "Sports", Trophy],
  ["other", "Other", CalendarDays],
] as const;

/** Pick the kind of event with big tap targets. Rebuild it with a new `key` after a failed submit. */
export function KindPicker({ value, onChange, optional }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">
        Kind of event{optional && <span className="font-normal text-muted"> (optional)</span>}
      </legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {KINDS.map(([v, label, Icon]) => (
          <label
            key={v}
            className="opt-pop flex h-12 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-[14px] font-medium transition-[border-color,background-color,transform] hover:border-control-hover active:scale-[0.98] has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-ink has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent"
          >
            <input type="radio" name="category" value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            <Icon className="size-4 shrink-0" aria-hidden />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const VENUES = ["Auditorium", "Main ground", "Amphitheatre", "Off campus"];

/** Quick venue suggestions under the venue field; tapping one fills it in. */
export function VenueChips({ value, onPick }: { value: string; onPick: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Venue suggestions">
      {VENUES.map((v) => (
        <Chip key={v} pressed={value === v} onClick={() => onPick(v)}>{v}</Chip>
      ))}
    </div>
  );
}
