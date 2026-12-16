"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { X } from "lucide-react";
import { playTap } from "@/lib/sound";

const EASE = "cubic-bezier(0.32, 0.72, 0, 1)"; // quick to leave, soft to arrive, never past the mark
const OPEN_MS = 440;
const CLOSE_MS = 340;

/**
 * A tile that lifts off a still page and grows into a larger view of itself (ticket piles, events).
 *
 * Built to stay smooth on a slow phone: the whole move is transforms, which the graphics chip runs by
 * itself, so loading tickets or a busy page can't make it stutter. Growing a window needs a moving clip,
 * so two nested boxes slide (one holds the left and top edge, the other the right and bottom) while the
 * content slides back by the same amount and stands still. `children` mount after the move has started,
 * and the large photo loads after it has landed; until then the tile's own photo, already on screen, stands in.
 */
export function Lift({ label, style, tile, onClosed, words, photo, children }: {
  label: string;
  style?: CSSProperties;
  /** The tile it grows from and returns to. */
  tile: () => HTMLElement | null;
  onClosed: () => void;
  /** Title and facts over the photo. */
  words: ReactNode;
  /** The large photo. */
  photo: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const a = useRef<HTMLDivElement>(null), b = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const [stage, setStage] = useState<"start" | "moving" | "still">("start");
  const [stand, setStand] = useState<string | null>(null); // the tile's photo, as already downloaded

  const move = (way: "open" | "close"): Promise<unknown> => {
    const d = dialog.current, t = tile();
    if (!d || !t || !a.current || !b.current || !inner.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
    const P = { left: d.offsetLeft, top: d.offsetTop, width: d.offsetWidth, height: d.offsetHeight }, T = t.getBoundingClientRect();
    const opening = way === "open";
    const time: KeyframeAnimationOptions = { duration: opening ? OPEN_MS : CLOSE_MS, easing: EASE, fill: opening ? "none" : "forwards" };
    // Scrolled far away or gone (a resize, a filter): fade instead of flying in from nowhere.
    if (!T.width || T.bottom < -80 || T.top > innerHeight + 80) return d.animate([{ opacity: opening ? 0 : 1 }, { opacity: opening ? 1 : 0 }], { ...time, duration: 200 }).finished;
    const x = Math.min(Math.max(T.left - P.left, 0), Math.max(0, P.width - T.width)); // the tile's window inside the big view
    const bx = x + T.width - P.width, by = T.height - P.height;
    const run = (el: HTMLElement, small: string) => el.animate(opening ? [{ transform: small }, { transform: "translate(0px, 0px)" }] : [{ transform: "translate(0px, 0px)" }, { transform: small }], time);
    const main = run(d, `translate(${T.left - P.left - x}px, ${T.top - P.top}px)`);
    run(a.current, `translate(${x}px, 0px)`);
    run(b.current, `translate(${bx - x}px, ${by}px)`);
    run(inner.current, `translate(${-bx}px, ${-by}px)`);
    // The tile's own face rides along and melts into the new view, or back out of it.
    const face = t.cloneNode(true) as HTMLElement;
    for (const at of ["data-front", "data-tilt"]) face.removeAttribute(at);
    face.classList.remove("h-full");
    face.classList.add("lift-face");
    face.inert = true;
    Object.assign(face.style, { left: `${x}px`, top: `${inner.current.scrollTop}px`, width: `${T.width}px`, height: `${T.height}px`, visibility: "visible", rotate: "" });
    inner.current.append(face);
    t.style.visibility = "hidden"; // it has left its place
    face.animate([{ opacity: opening ? 1 : 0 }, { opacity: opening ? 0 : 1 }], { duration: opening ? 130 : 150, delay: opening ? 0 : 90, easing: "linear", fill: "both" });
    d.querySelectorAll<HTMLElement>("[data-words]").forEach((w) => w.animate([{ opacity: opening ? 0 : 1 }, { opacity: opening ? 1 : 0 }], { duration: opening ? 220 : 90, delay: opening ? 110 : 0, easing: "linear", fill: opening ? "backwards" : "forwards" }));
    return main.finished.catch(() => null).then(() => { if (opening) face.remove(); });
  };

  useLayoutEffect(() => {
    const d = dialog.current, root = document.documentElement, t = tile();
    if (!d) return;
    const gap = innerWidth - root.clientWidth;
    root.style.overflow = "hidden"; // the page behind holds still
    if (gap) root.style.paddingRight = `${gap}px`;
    if (!d.open) d.showModal();
    let alive = true;
    const img = t?.querySelector("img");
    setStand(img?.currentSrc || img?.src || null);
    void move("open").then(() => { if (alive) setStage("still"); });
    const next = requestAnimationFrame(() => requestAnimationFrame(() => { if (alive) setStage((s) => (s === "start" ? "moving" : s)); }));
    return () => {
      alive = false;
      cancelAnimationFrame(next);
      d.getAnimations({ subtree: true }).forEach((x) => { if (!(x instanceof CSSAnimation) && !(x instanceof CSSTransition)) x.cancel(); });
      d.querySelectorAll(".lift-face").forEach((g) => g.remove());
      root.style.overflow = ""; root.style.paddingRight = "";
      if (t) t.style.visibility = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, []);

  const close = async () => {
    const d = dialog.current;
    if (closing.current || !d) return;
    closing.current = true;
    playTap();
    d.getAnimations({ subtree: true }).forEach((x) => x.finish());
    d.querySelectorAll(".lift-face").forEach((g) => g.remove());
    d.setAttribute("data-leaving", "");
    inner.current?.scrollTo({ top: 0, behavior: "instant" });
    await move("close");
    d.close();
    onClosed();
  };

  return (
    <dialog ref={dialog} aria-label={label} style={style} className="lift" onCancel={(e) => { e.preventDefault(); void close(); }} onClick={(e) => { if (e.target === e.currentTarget) void close(); }}>
      <div ref={a} className="lift-clip"><div ref={b} className="lift-clip">
        <div ref={inner} className="lift-in">
          {/* Stays in reach while a long view scrolls under it. */}
          <div data-words className="pointer-events-none sticky top-3 z-[6] flex h-0 justify-end pr-3">
            <button type="button" onClick={() => void close()} className="pointer-events-auto mt-3 grid size-11 place-items-center rounded-full bg-black/65 text-white transition-[background-color,transform] duration-300 hover:bg-black/85 active:scale-95">
              <X className="size-[18px]" strokeWidth={2.2} aria-hidden /><span className="sr-only">Close</span>
            </button>
          </div>
          <LiftTop words={words} stand={stand} photo={stage === "still" ? photo : null} />
          {stage !== "start" && <div className="lift-body">{children}</div>}
        </div>
      </div></div>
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
      <div data-words className="relative z-[1]">{words}</div>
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
