"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { playTap } from "@/lib/sound";

const EASE_OPEN = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_CLOSE = "cubic-bezier(0.4, 0, 1, 1)";
const OPEN_MS = 280;
const CLOSE_MS = 190;

/**
 * A tile that opens cleanly into a larger view (ticket piles, events).
 *
 * Uses a single GPU-composited transform + opacity animation on the <dialog> itself
 * (no nested clip counter-transforms, no cloned DOM ghost faces, no visibility hacks),
 * so it never jumps to a corner, never stutters on Android, and never leaves a lingering box on exit.
 */
export function Lift({ label, style, tile, onClosed, words, photo, children }: {
  label: string;
  style?: CSSProperties;
  /** The tile it originates from. */
  tile: () => HTMLElement | null;
  onClosed: () => void;
  /** Title and facts over the photo. */
  words: ReactNode;
  /** The large photo. */
  photo: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const [ready, setReady] = useState(false);
  const [stand, setStand] = useState<string | null>(null);

  const originDelta = (d: HTMLDialogElement) => {
    const t = tile();
    if (!t) return { dx: 0, dy: 24 };
    const tr = t.getBoundingClientRect();
    if (!tr.width || tr.bottom < -40 || tr.top > innerHeight + 40) return { dx: 0, dy: 24 };
    const dr = d.getBoundingClientRect();
    const rawX = (tr.left + tr.width / 2) - (dr.left + dr.width / 2);
    const rawY = (tr.top + tr.height / 2) - (dr.top + dr.height / 2);
    // Gentle directional nudge from the tapped tile without ever flying off-screen.
    return {
      dx: Math.max(-72, Math.min(72, rawX * 0.22)),
      dy: Math.max(-64, Math.min(64, rawY * 0.22)),
    };
  };

  useLayoutEffect(() => {
    const d = dialog.current, root = document.documentElement, t = tile();
    if (!d) return;
    const gap = innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (gap) root.style.paddingRight = `${gap}px`;
    if (!d.open) d.showModal();
    const img = t?.querySelector("img");
    setStand(img?.currentSrc || img?.src || null);

    let alive = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      void Promise.resolve().then(() => { if (alive) setReady(true); });
    } else {
      const { dx, dy } = originDelta(d);
      const anim = d.animate(
        [
          { opacity: 0, transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.93)` },
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
        ],
        { duration: OPEN_MS, easing: EASE_OPEN },
      );
      anim.finished.catch(() => null).then(() => { if (alive) setReady(true); });
    }

    return () => {
      alive = false;
      d.getAnimations().forEach((x) => x.cancel());
      root.style.overflow = "";
      root.style.paddingRight = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);

  const close = async () => {
    const d = dialog.current;
    if (closing.current || !d) return;
    closing.current = true;
    playTap();
    d.setAttribute("data-leaving", "");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      d.getAnimations().forEach((x) => x.cancel());
      const { dx, dy } = originDelta(d);
      try {
        await d.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
            { opacity: 0, transform: `translate3d(${dx * 0.7}px, ${dy * 0.7}px, 0) scale(0.95)` },
          ],
          { duration: CLOSE_MS, easing: EASE_CLOSE, fill: "forwards" },
        ).finished;
      } catch {
        // animation cancelled
      }
    }
    if (d.open) d.close();
    onClosed();
  };

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      style={style}
      className="lift"
      onCancel={(e) => { e.preventDefault(); void close(); }}
      onClick={(e) => { if (e.target === e.currentTarget) void close(); }}
    >
      <div className="lift-clip">
        <div ref={inner} className="lift-in">
          <div className="pointer-events-none sticky top-3 z-[6] flex h-0 justify-end pr-3">
            <button
              type="button"
              onClick={() => void close()}
              className="pointer-events-auto mt-3 grid size-11 touch-manipulation place-items-center rounded-full bg-black/65 text-white transition-[background-color,transform] duration-200 ease-[var(--ease-glide)] hover:bg-black/85 active:scale-95"
            >
              <X className="size-[18px]" strokeWidth={2.2} aria-hidden />
              <span className="sr-only">Close</span>
            </button>
          </div>
          <LiftTop words={words} stand={stand} photo={ready ? photo : null} />
          <div className="lift-body">{children}</div>
        </div>
      </div>
    </dialog>
  );
}

/** The photo with the words on it. Also used on its own where there is nothing to lift from. */
export function LiftTop({ words, photo, stand }: { words: ReactNode; photo: ReactNode; stand?: string | null }) {
  return (
    <div className="lift-top">
      <span aria-hidden className="absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- the tile's photo, already in the browser's cache */}
        {stand && <img src={stand} alt="" className="absolute inset-0 size-full object-cover" />}
        {photo && <span className="lift-photo">{photo}</span>}
      </span>
      <div className="relative z-[1]">{words}</div>
    </div>
  );
}

/** Starts loading when someone is about to tap: on hover, on focus, or as a finger lands. */
export function useIntent(load: () => void) {
  const done = useRef(false);
  const go = () => { if (!done.current) { done.current = true; load(); } };
  useEffect(() => { done.current = false; }, []);
  return { onPointerEnter: go, onPointerDown: go, onFocus: go };
}
