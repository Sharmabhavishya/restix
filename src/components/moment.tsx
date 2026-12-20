"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { buzz, playDone } from "@/lib/sound";
import { SoundToggle } from "./sound-toggle";

// The big tick, like the one after a UPI payment. When something real has just worked (a request sent,
// a yes, a ticket handed over, a listing live) it comes up for a moment with the one thing worth
// knowing next. It only follows a success from the server, closes by itself, on any tap or with
// Escape, and never says a ticket is genuine: ResTix doesn't check tickets.
export interface Moment { title: string; text: string }
const EVENT = "restix:moment";
const SHOW_MS = 3200;

export function celebrate(m: Moment) {
  window.dispatchEvent(new CustomEvent<Moment>(EVENT, { detail: m }));
}

export function MomentHost() {
  const [moment, setMoment] = useState<(Moment & { key: number }) | null>(null);
  const count = useRef(0);
  const [leaving, setLeaving] = useState(false);
  const close = useCallback(() => setLeaving(true), []);
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => { setMoment(null); setLeaving(false); }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 230);
    return () => window.clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    const show = (e: Event) => {
      setLeaving(false);
      setMoment({ ...(e as CustomEvent<Moment>).detail, key: ++count.current });
      playDone();
      buzz(30);
    };
    window.addEventListener(EVENT, show);
    return () => window.removeEventListener(EVENT, show);
  }, []);

  useEffect(() => {
    if (!moment) return;
    const t = window.setTimeout(close, SHOW_MS);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", key);
    return () => { window.clearTimeout(t); window.removeEventListener("keydown", key); };
  }, [moment, close]);

  return (
    <>
      {/* Always there, so screen readers announce what lands in it. */}
      <p role="status" className="sr-only">{moment ? `${moment.title} ${moment.text}` : ""}</p>
      {moment && (
        <div key={moment.key} onClick={close} data-leaving={leaving || undefined} className="moment fixed inset-0 z-[60] flex flex-col items-center justify-center bg-surface px-6 text-center text-ink">
          <span aria-hidden className="relative grid size-32 place-items-center sm:size-36">
            <span className="moment-halo absolute inset-0 rounded-full bg-buy" />
            <span className="moment-disc absolute inset-0 rounded-full bg-buy" />
            <svg viewBox="0 0 64 64" className="relative size-20 sm:size-24" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
              <path className="moment-tick" pathLength={1} d="M17 33.5 27.5 44 47.5 22" />
            </svg>
          </span>
          <p aria-hidden className="moment-text mt-8 font-display text-[clamp(2rem,7vw,3rem)] leading-[1] font-extrabold tracking-[-0.035em]">{moment.title}</p>
          <p aria-hidden className="moment-text mt-3 max-w-[34ch] text-[16px] leading-relaxed text-ink-soft" style={{ "--i": 1 } as React.CSSProperties}>{moment.text}</p>
          <div className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] flex items-center justify-center gap-6 text-muted">
            <SoundToggle />
            <button type="button" onClick={close} className="min-h-11 touch-manipulation text-[13px] font-medium text-ink underline">Close</button>
          </div>
        </div>
      )}
    </>
  );
}

/** Shows a moment once when a page opens after a redirect (a listing that just went live). */
export function MomentOnArrival({ once, ...m }: Moment & { once: string }) {
  const { title, text } = m;
  useEffect(() => {
    // After the host has mounted; a reload of the same page doesn't replay it.
    const t = window.setTimeout(() => {
      try {
        if (sessionStorage.getItem(once)) return;
        sessionStorage.setItem(once, "1");
      } catch { /* no storage: show it */ }
      celebrate({ title, text });
    }, 60);
    return () => window.clearTimeout(t);
  }, [once, title, text]);
  return null;
}
