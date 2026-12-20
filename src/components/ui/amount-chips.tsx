"use client";

import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";

export interface AmountChip {
  label: string;
  paise: number;
}

/** Whole rupees, never below ₹1. */
export function roundRupees(paise: number): number {
  return Math.max(100, Math.round(paise / 100) * 100);
}

/** "5% off", "10% off"... of a price, in whole rupees, kept strictly under it and without repeats. */
export function percentOff(basePaise: number, percents: number[]): AmountChip[] {
  const seen = new Set<number>();
  return percents
    .map((p) => ({ label: `${p}% off`, paise: roundRupees(basePaise * (1 - p / 100)) }))
    .filter((c) => c.paise < basePaise && !seen.has(c.paise) && seen.add(c.paise));
}

/**
 * One-tap amounts under a rupee field. Each chip writes its amount into the field (as typed text,
 * so the server still parses and checks it); the one matching the current text shows as pressed.
 */
export function AmountChips({
  chips, value, onPick, label, grid = false,
}: {
  chips: AmountChip[];
  value: string;
  onPick: (text: string) => void;
  label: string;
  /** Equal tiles in one row (label over amount) instead of wrapping pills: tidier on phones. */
  grid?: boolean;
}) {
  if (chips.length === 0) return null;
  const current = parseRupees(value);
  if (grid) {
    return (
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${chips.length}, minmax(0, 1fr))` }} role="group" aria-label={label}>
        {chips.map((c) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={current === c.paise}
            onClick={() => onPick(paiseToInput(c.paise))}
            className="chip-pop flex min-h-14 min-w-0 touch-manipulation flex-col items-center justify-center rounded-[10px] border border-border bg-surface px-1.5 py-2 transition-[border-color,background-color,transform] duration-150 hover:border-control-hover active:scale-[0.97] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink sm:px-2"
          >
            <span className="text-[12px] font-medium text-muted">{c.label}</span>
            <span className="num text-[16px] leading-tight font-semibold">{formatPaise(c.paise)}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {chips.map((c) => (
        <button
          key={c.label}
          type="button"
          aria-pressed={current === c.paise}
          onClick={() => onPick(paiseToInput(c.paise))}
          className="chip-pop inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-[14px] font-medium transition-[border-color,background-color,transform] duration-150 hover:border-control-hover active:scale-[0.97] aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent-ink sm:min-h-9"
        >
          {c.label} <span className="num text-muted">{formatPaise(c.paise)}</span>
        </button>
      ))}
    </div>
  );
}
