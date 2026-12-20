"use client";

import { useCallback, useLayoutEffect, useRef, type ComponentProps, type MouseEvent } from "react";

const ON = '[aria-selected="true"], [aria-current="page"], [aria-current="true"], [aria-checked="true"]';

/**
 * A row (or column) of tabs whose highlight slides to the one you pick, the moment you pick it. Until
 * the script runs, the tabs show their own highlight, so nothing is ever missing.
 * `pill` styles the moving part.
 */
export function Glide({ pill, className = "", children, ...rest }: ComponentProps<"div"> & { pill: string }) {
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const last = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
  const place = useCallback((to?: HTMLElement | null, slide = true) => {
    const b = box.current, d = dot.current;
    const el = to ?? b?.querySelector<HTMLElement>(ON);
    if (!b || !d) return;
    const w = el?.offsetWidth ?? 0;
    if (!el || !w) {
      d.style.opacity = "0";
      last.current = null;
      return;
    }
    const h = el.offsetHeight;
    // Offsets, not rectangles: they ignore any entrance animation the tabs are in the middle of.
    let x = 0, y = 0;
    for (let n: HTMLElement | null = el; n && n !== b && b.contains(n); n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    const prev = last.current;
    if (prev && prev.x === x && prev.y === y && prev.w === w && prev.h === h) return;
    const first = b.dataset.glide !== "on";
    d.style.transitionDuration = first || !slide ? "0ms" : "";
    d.style.opacity = "1";
    if (!prev || prev.w !== w) d.style.width = `${w}px`;
    if (!prev || prev.h !== h) d.style.height = `${h}px`;
    d.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    last.current = { x, y, w, h };
    b.dataset.glide = "on";
  }, []);
  useLayoutEffect(() => { place(); }); // every render: the picked tab may have changed
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => place(null, false));
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [place]);
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // opens elsewhere, so this page's tab stays
    const t = (e.target as HTMLElement).closest<HTMLElement>("a, [role=tab], [role=radio]");
    if (t && box.current?.contains(t)) place(t);
  };
  return (
    <div {...rest} ref={box} onClick={pick} className={`glide relative isolate ${className}`}>
      <span ref={dot} aria-hidden className={`glide-pill ${pill}`} />
      {children}
    </div>
  );
}
