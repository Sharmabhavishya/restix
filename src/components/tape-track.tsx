"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Pixels per second. Every tape runs at this speed, however long its words are. */
const SPEED = 70;

/**
 * The moving part of a tape. One loop is half its width (the words are there twice), so its time is that width over a
 * fixed speed. With the same time for every tape (the old way), a tape with longer words moved faster than the others.
 */
export function TapeTrack({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const pace = () => { el.style.animationDuration = `${(el.scrollWidth / 2 / SPEED).toFixed(2)}s`; };
    pace();
    const ro = new ResizeObserver(pace);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
