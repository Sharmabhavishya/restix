"use client";

import { useEffect } from "react";

/**
 * Scroll reveals that work in every browser. Marks the page as motion-capable (so nothing is ever
 * hidden without script), then lets each `[data-reveal]` element rise in the first time it enters
 * the viewport. Does nothing at all for people who prefer reduced motion.
 */
export function MotionRoot({ selector }: { selector?: string } = {}) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    // Reading pages opt whole blocks in with a selector; they get the gentler "soft" rise.
    if (selector) for (const el of document.querySelectorAll<HTMLElement>(selector)) el.dataset.reveal ??= "soft";
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    // Anything already within/above the viewport shows at once; only what's below the fold waits for its turn.
    const vh = window.innerHeight;
    for (const el of els) if (el.getBoundingClientRect().top >= vh) el.classList.add("reveal-wait");
    root.classList.add("js-motion");
    const timers: number[] = [];
    const reveal = (el: HTMLElement) => {
      if (!el.classList.contains("reveal-wait")) return;
      el.classList.replace("reveal-wait", "reveal-run");
      io.unobserve(el);
      const i = Number(getComputedStyle(el).getPropertyValue("--i")) || 0;
      timers.push(window.setTimeout(() => el.classList.remove("reveal-run"), 1100 + i * 90));
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting && e.boundingClientRect.top >= window.innerHeight) continue;
          reveal(e.target as HTMLElement);
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.01 },
    );
    for (const el of els) if (el.classList.contains("reveal-wait")) io.observe(el);
    // Catch layout shifts / Android dynamic viewport resizes and ensure tall mobile blocks never stay hidden.
    timers.push(
      window.setTimeout(() => {
        const curVh = window.innerHeight;
        for (const el of els) if (el.getBoundingClientRect().top < curVh) reveal(el);
      }, 600),
      window.setTimeout(() => {
        for (const el of els) reveal(el);
      }, 1800),
    );
    return () => {
      io.disconnect();
      for (const id of timers) window.clearTimeout(id);
      for (const el of els) el.classList.remove("reveal-wait", "reveal-run");
      root.classList.remove("js-motion");
    };
  }, [selector]);
  return null;
}
