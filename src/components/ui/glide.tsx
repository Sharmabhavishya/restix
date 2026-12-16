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
  const place = useCallback((to?: HTMLElement | null, slide = true) => {
    const b = box.current, d = dot.current;
    const el = to ?? b?.querySelector<HTMLElement>(ON);
    if (!b || !d) return;
    if (!el || !el.offsetWidth) { d.style.opacity = "0"; return; }
    const first = b.dataset.glide !== "on";
    d.style.transitionDuration = first || !slide ? "0ms" : "";
    // Offsets, not rectangles: they ignore any entrance animation the tabs are in the middle of.
    let x = 0, y = 0;
    for (let n: HTMLElement | null = el; n && n !== b; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    d.style.opacity = "1";
    d.style.width = `${el.offsetWidth}px`;
    d.style.height = `${el.offsetHeight}px`;
    d.style.transform = `translate(${x}px, ${y}px)`;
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
