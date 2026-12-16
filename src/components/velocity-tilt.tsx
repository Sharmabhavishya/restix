"use client";

import { useEffect } from "react";

const MAX = 2.4;

/**
 * Tickets hang a little loose: sweep the cursor across one, or fling the page on a phone, and it swings
 * with the speed, then settles. One listener for the whole page; any element with `data-tilt` joins in.
 * Frames run only while something is moving. Off with reduced motion.
 */
export function VelocityTilt() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const moving = new Map<HTMLElement, { angle: number; speed: number; pull: number }>();
    let frame = 0, lastX = 0, lastT = 0, lastY = window.scrollY, lastS = 0;
    const tick = () => {
      for (const [el, m] of moving) {
        // A damped spring toward the pull, which itself fades.
        m.speed = (m.speed + (m.pull - m.angle) * 0.1) * 0.78;
        m.angle += m.speed;
        m.pull *= 0.86;
        if (!el.isConnected || (Math.abs(m.angle) < 0.03 && Math.abs(m.speed) < 0.03 && Math.abs(m.pull) < 0.03)) { el.style.rotate = ""; moving.delete(el); }
        else el.style.rotate = `${m.angle.toFixed(2)}deg`;
      }
      frame = moving.size ? requestAnimationFrame(tick) : 0;
    };
    const push = (el: HTMLElement, pull: number) => {
      const m = moving.get(el) ?? { angle: 0, speed: 0, pull: 0 };
      m.pull = Math.max(-MAX, Math.min(MAX, pull));
      moving.set(el, m);
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
      const dt = e.timeStamp - lastT, v = dt > 0 && dt < 80 ? (e.clientX - lastX) / dt : 0;
      lastX = e.clientX; lastT = e.timeStamp;
      if (e.pointerType !== "mouse" || Math.abs(v) < 0.25) return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]");
      if (el) push(el, v * 1.3);
    };
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const onScroll = (e: Event) => {
      const dt = e.timeStamp - lastS, v = dt > 0 && dt < 120 ? (window.scrollY - lastY) / dt : 0;
      lastY = window.scrollY; lastS = e.timeStamp;
      if (Math.abs(v) < 0.6) return;
      let i = 0;
      for (const el of document.querySelectorAll<HTMLElement>("[data-tilt]")) {
        const r = el.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) push(el, v * 0.3 * (i++ % 2 ? -1 : 1));
      }
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    if (touch) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      for (const el of moving.keys()) el.style.rotate = "";
    };
  }, []);
  return null;
}
