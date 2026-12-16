"use client";

/** An on/off switch. The label sits beside it, so pass its id in `labelledBy` (or a `label`). */
export function Switch({ on, onChange, labelledBy, label, disabled }: { on: boolean; onChange: (on: boolean) => void; labelledBy?: string; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-labelledby={labelledBy} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative inline-flex h-8 w-[3.25rem] flex-none items-center rounded-full transition-colors duration-200 before:absolute before:-inset-2 before:content-[''] ${on ? "bg-buy" : "bg-control-hover"}`}
    >
      <span aria-hidden className="sw-thumb" />
    </button>
  );
}
