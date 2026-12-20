"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { WheelOption } from "@/lib/wheel-time";

export const WHEEL_ROW = 40; // px per row
const SIDE_ROWS = 2; // rows shown above and below the selected one

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * One drum of an iOS-style picker: a scroll-snap column whose rows tilt away from the middle.
 * The value is committed once scrolling settles (scrollend, or a short pause where that event
 * doesn't exist), so momentum flicks don't send a burst of changes.
 *
 * It's a pointer and touch enhancement: the wheel is aria-hidden and out of the tab order, and the
 * caller keeps a real, labelled input beside it for keyboards, screen readers and typing.
 */
export function Wheel({
  options,
  value,
  onChange,
  className = "",
  align = "center",
}: {
  options: WheelOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  align?: "center" | "start" | "end";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rows = useRef<(HTMLDivElement | null)[]>([]);
  const frame = useRef(0);
  const settleTimer = useRef(0);
  const lastIndex = useRef(-1);
  // Where a programmatic scroll is heading; null while the person is the one scrolling.
  const target = useRef<number | null>(null);
  const latest = useRef({ options, value, onChange });
  useIsoLayoutEffect(() => {
    latest.current = { options, value, onChange };
  });

  const index = Math.max(0, options.findIndex((o) => o.value === value));

  // Tilt and fade each nearby row by its distance from the middle, like a real drum.
  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const pos = el.scrollTop / WHEEL_ROW;
    const flat = prefersReducedMotion();
    const from = Math.max(0, Math.floor(pos) - SIDE_ROWS - 2);
    const to = Math.min(rows.current.length - 1, Math.ceil(pos) + SIDE_ROWS + 2);
    for (let i = from; i <= to; i++) {
      const row = rows.current[i];
      if (!row) continue;
      const d = i - pos;
      const ad = Math.min(Math.abs(d), 3);
      row.style.opacity = String(1 - ad * 0.3);
      row.style.transform = flat ? "" : `perspective(320px) rotateX(${(-d * 20).toFixed(2)}deg) scale(${(1 - ad * 0.06).toFixed(3)})`;
    }
    const near = Math.round(pos);
    if (near !== lastIndex.current) {
      if (lastIndex.current !== -1 && target.current === null && !flat && "vibrate" in navigator) {
        // A tiny tick per row on phones that support it (Android Chrome; iOS Safari ignores it).
        try { navigator.vibrate(4); } catch { /* not allowed yet */ }
      }
      lastIndex.current = near;
    }
  }, []);

  const settle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    const el = ref.current;
    if (!el) return;
    const { options: opts, value: current, onChange: commit } = latest.current;
    const i = Math.min(opts.length - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_ROW)));
    if (target.current !== null) {
      // A programmatic scroll finished; if it was cut short, finish the trip.
      const t = target.current;
      target.current = null;
      if (i !== t) el.scrollTo({ top: t * WHEEL_ROW });
      return;
    }
    if (opts[i] && opts[i].value !== current) commit(opts[i].value);
  }, []);

  // Follow the value when it changes from outside (a chip, the typed input, another drum).
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const want = index * WHEEL_ROW;
    if (Math.abs(el.scrollTop - want) < 1) {
      paint();
      return;
    }
    const first = lastIndex.current === -1;
    target.current = index;
    el.scrollTo({ top: want, behavior: first || prefersReducedMotion() ? "instant" : "smooth" });
    if (first) {
      target.current = null;
      lastIndex.current = index;
    }
    paint();
  }, [index, options.length, paint]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(paint);
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(settle, 140);
    };
    // Any hand on the wheel takes over from a programmatic scroll.
    const takeOver = () => { target.current = null; };
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("scrollend", settle, { passive: true });
    el.addEventListener("pointerdown", takeOver, { passive: true });
    el.addEventListener("touchstart", takeOver, { passive: true });
    el.addEventListener("wheel", takeOver, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("scrollend", settle);
      el.removeEventListener("pointerdown", takeOver);
      el.removeEventListener("touchstart", takeOver);
      el.removeEventListener("wheel", takeOver);
      cancelAnimationFrame(frame.current);
      window.clearTimeout(settleTimer.current);
    };
  }, [paint, settle]);

  const justify = align === "start" ? "justify-start pl-3" : align === "end" ? "justify-end pr-3" : "justify-center";

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`wheel relative z-10 snap-y snap-mandatory overflow-y-auto overscroll-y-contain ${className}`}
      style={{ height: WHEEL_ROW * (SIDE_ROWS * 2 + 1), paddingBlock: WHEEL_ROW * SIDE_ROWS, overscrollBehaviorY: "contain" }}
    >
      {options.map((o, i) => (
        <div
          key={o.value}
          ref={(node) => { rows.current[i] = node; }}
          onClick={() => {
            const el = ref.current;
            if (!el) return;
            target.current = null;
            el.scrollTo({ top: i * WHEEL_ROW, behavior: prefersReducedMotion() ? "instant" : "smooth" });
          }}
          className={`num flex cursor-pointer snap-center items-center whitespace-nowrap select-none ${justify} ${
            i === index ? "font-semibold text-ink" : "text-muted"
          }`}
          style={{ height: WHEEL_ROW, fontSize: 17 }}
        >
          {o.label}
        </div>
      ))}
    </div>
  );
}
