"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { toggleSaved } from "@/app/(app)/listings/actions";

/**
 * Heart a listing to keep it on your watchlist. Flips at once and settles when the server
 * answers; if the server says no, it flips back and says why.
 */
export function SaveButton({ listingId, saved, label = false }: { listingId: string; saved: boolean; label?: boolean }) {
  const [state, setState] = useState(saved);
  const [optimistic, setOptimistic] = useOptimistic(state);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const [just, setJust] = useState(false); // tapped now, so the liquid moves; hearts saved earlier sit still

  const toggle = () => {
    const next = !optimistic;
    setError(null);
    setJust(true);
    start(async () => {
      setOptimistic(next);
      const result = await toggleSaved(listingId, next);
      if (result.ok) setState(Boolean(result.saved));
      else setError(result.error ?? "Couldn't save that.");
    });
  };

  return (
    <span className="relative inline-flex flex-col items-center">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic}
        data-just={just}
        onAnimationEnd={(e) => { if (e.animationName === "lh-gulp") setJust(false); }}
        aria-label={optimistic ? "Saved. Remove from saved" : "Save this listing"}
        className={`save-heart group/save inline-flex h-11 min-w-11 items-center sm:h-10 sm:min-w-10 justify-center gap-1.5 rounded-full border px-2.5 text-sm font-medium transition-colors duration-150 ${
          optimistic ? "border-accent-track bg-accent-soft text-accent-strong" : "border-border bg-surface text-muted hover:border-control-hover hover:text-ink"
        }`}
      >
        <LiquidHeart />
        {label && <span>{optimistic ? "Saved" : "Save"}</span>}
      </button>
      {error && (
        <span role="alert" className="absolute top-full right-0 z-10 mt-1 w-48 rounded-[var(--radius-control)] bg-primary px-2 py-1 text-[12px] text-on-primary">
          {error}
        </span>
      )}
    </span>
  );
}

const HEART = "M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z";

/** The heart fills up like a glass: a wave rises inside the outline, a few drops jump out. Styles: motion.css. */
function LiquidHeart() {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className="lh size-5 overflow-visible" aria-hidden>
      <clipPath id={id}><path d={HEART} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <g className="lh-level"><path className="lh-wave" fill="currentColor" d="M-2 3c4-3 8-3 12 0s8 3 12 0 8-3 12 0 8 3 12 0 8-3 12 0v30H-2Z" /></g>
      </g>
      <path d={HEART} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {[["-9px", "-8px"], ["1px", "-12px"], ["10px", "-7px"]].map(([dx, dy], i) => (
        <circle key={i} className="lh-drop" cx={7 + i * 5} cy="4" r={i === 1 ? 1.8 : 1.4} fill="currentColor" style={{ "--dx": dx, "--dy": dy } as React.CSSProperties} />
      ))}
    </svg>
  );
}
