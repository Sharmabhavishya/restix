"use client";

import type { ReactNode } from "react";
import { CalendarDays, Music, PartyPopper, Sparkles, Trophy, Wine, Wrench } from "lucide-react";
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

/** A one-tap shortcut for a date-time field: what it says and the value it sets ("" clears it). */
export interface DateChip {
  label: string;
  value: string;
}

/**
 * A date-and-time field with one-tap shortcuts and an iOS-style wheel. The value is the same
 * "YYYY-MM-DDTHH:mm" text a datetime-local input holds, so the server contract doesn't change.
 * The real input stays (typing, keyboards, screen readers); the chips and the wheel fill it in.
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

  return (
    <Field label={label} htmlFor={id} optional={optional} error={error ?? (beforeStart ? "That's before it starts." : undefined)} hint={inPast ? <span className="font-medium text-notice-ink">That date has already passed. Is that right?</span> : hint}>
      <Input id={id} name={name} type="datetime-local" value={value} max={max} onChange={(e) => onChange(e.target.value)} {...describedBy(id, error ?? (beforeStart ? "x" : undefined), Boolean(hint))} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick picks">
        {chips ? (
          chips.map((c) => (
            <Chip key={c.label} pressed={value === c.value} onClick={() => onChange(c.value)}>{c.label}</Chip>
          ))
        ) : isEnd ? (
          <>
            {[2, 3, 4].map((h) => (
              <Chip key={h} pressed={Boolean(startValue) && value === plusHours(startValue!, h)} onClick={() => onChange(plusHours(startValue!, h))}>
                {h} hours later
              </Chip>
            ))}
            <Chip pressed={Boolean(startValue) && value === tillLate(startValue!)} onClick={() => onChange(tillLate(startValue!))}>Till late</Chip>
          </>
        ) : (
          <>
            {quickDays(today).map((d) => (
              <Chip key={d.key} pressed={ymd === d.ymd} onClick={() => onChange(joinLocal(d.ymd, time))}>{d.label}</Chip>
            ))}
            {ymd && QUICK_TIMES.map((t) => (
              <Chip key={t.time} pressed={time === t.time} onClick={() => onChange(joinLocal(ymd, t.time))}>{t.label}</Chip>
            ))}
          </>
        )}
      </div>
      {picked && (
        <>
          <DateTimeWheel value={value} onChange={onChange} today={today} maxYmd={max?.slice(0, 10)} />
          <p className="flex items-center justify-between gap-3 text-[13px]" aria-live="polite">
            <span className="num font-medium text-ink">{formatDateTime(picked)}</span>
            <span className="text-muted">{countdown(picked)}</span>
          </p>
        </>
      )}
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
