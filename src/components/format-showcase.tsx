"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Ticket, User } from "lucide-react";
import { NumberRoll } from "./ui/number-roll";
import Image, { type StaticImageData } from "next/image";
import type { TicketFormat } from "@/lib/listing-rules";
import { FORMAT_ICON } from "./format-icon";
import { STEPS } from "./format-showcase-steps";

export interface ShowcaseItem {
  key: TicketFormat;
  label: string;
  /** The one thing to watch for with this kind. */
  rule: string;
  /** The kind of night it gets you into. */
  photo: StaticImageData;
  /** The example's tint (--band variables). */
  tint: CSSProperties;
  /** An example price, for the stub. */
  price: string;
}

/** How long each kind stays open while the wallet plays by itself. */
const STEP_MS = 4200;
const REDUCE = "(prefers-reduced-motion: reduce)";
const onMotionChange = (cb: () => void) => { const mq = window.matchMedia(REDUCE); mq.addEventListener("change", cb); return () => mq.removeEventListener("change", cb); };

/**
 * The kinds of ticket as a wallet: one open ticket and the rest as slim tinted spines. Tap a spine and it grows into
 * the ticket (the others narrow at the same time, so nothing jumps): its night across the top, the first two moves,
 * and the stub with the last one, which is always "then pay". On phones they stack and the one you tap opens in place.
 * It plays by itself while it's on screen, like stories: a bar fills along the stub, then the next one opens. A
 * cursor or finger on it holds it still. On the open ticket a ticket travels from one student to the other, and only
 * then the money goes back: the rule, shown. With reduced motion nothing plays and every change is instant.
 */
export function FormatShowcase({ items, children }: { items: ShowcaseItem[]; /** The words beside it. */ children?: ReactNode }) {
  const [open, setOpen] = useState(0);
  const [inView, setInView] = useState(false);
  const [held, setHeld] = useState(false);
  const motion = useSyncExternalStore(onMotionChange, () => !window.matchMedia(REDUCE).matches, () => false);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);
  const playing = motion && inView && !held;
  const go = (i: number) => { const n = (i + items.length) % items.length; setOpen(n); tabs.current[n]?.focus(); };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (step) { e.preventDefault(); go(open + step); }
  };

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,7fr)] lg:items-center lg:gap-12">
      <div className="min-w-0">{children}</div>
      <div
        ref={root} role="group" aria-label="Kinds of ticket" onKeyDown={onKey} className="wal"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
        onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
      >
        {items.map((it, i) => {
          const on = i === open;
          const Icon = FORMAT_ICON[it.key];
          const [first, second, last] = STEPS[it.key];
          return (
            <div key={it.key} data-on={on} style={it.tint} className="wal-item">
              <button
                ref={(el) => { tabs.current[i] = el; }}
                type="button" id={`wal-tab-${it.key}`} aria-expanded={on} aria-controls={`wal-panel-${it.key}`}
                onClick={() => setOpen(i)}
                className="wal-spine"
              >
                <span aria-hidden className="grid size-9 flex-none place-items-center rounded-full bg-[var(--band-strong)] text-[var(--band-ink)]"><Icon className="size-[18px]" strokeWidth={2} /></span>
                <span className="wal-label">{it.label}</span>
              </button>
              <div id={`wal-panel-${it.key}`} role="region" aria-labelledby={`wal-tab-${it.key}`} inert={!on} className="wal-body">
                <div className="wal-ticket">
                  <div className="relative isolate h-40 overflow-hidden rounded-t-[22px] sm:h-52">
                    <Image src={it.photo} alt="" fill placeholder="blur" sizes="(min-width: 1024px) 560px, 100vw" className="-z-10 object-cover" />
                    <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(12_6_9/0.85),rgb(12_6_9/0.1)_70%)]" />
                    {/* The handover in small: the ticket goes across first, the money comes back after. */}
                    {on && (
                      <span key={open} aria-hidden className="wal-pass absolute top-4 right-4 flex items-center gap-1 rounded-full bg-black/80 px-2 py-1.5">
                        <span className="grid size-7 place-items-center rounded-full bg-white/15 text-white"><User className="size-3.5" /></span>
                        <span className="wal-lane relative mx-1 h-7 w-20">
                          <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-white/35" />
                          <i className="wal-tix absolute top-1/2 left-0 grid size-6 place-items-center rounded-[6px] bg-accent text-white"><Ticket className="size-3.5" /></i>
                          <i className="wal-coin absolute top-1/2 right-0 grid size-6 place-items-center rounded-full bg-buy text-[11px] font-bold text-white not-italic">₹</i>
                        </span>
                        <span className="grid size-7 place-items-center rounded-full bg-white/15 text-white"><User className="size-3.5" /></span>
                      </span>
                    )}
                    <p className="absolute bottom-4 left-5 font-display text-[clamp(2rem,4vw,2.75rem)] leading-none font-extrabold tracking-[-0.04em] text-white">{/^[A-Z]+$/.test(it.label) ? it.label : it.label.toLowerCase()}</p>
                  </div>
                  <ol className="flex flex-col gap-3 px-5 pt-5 pb-4">
                    {[first, second].map(([StepIcon, text], k) => (
                      <li key={text} className="wal-step flex items-center gap-3 text-[15px] font-semibold" style={{ "--k": k } as CSSProperties}>
                        <span aria-hidden className="grid size-9 flex-none place-items-center rounded-full bg-[var(--band-strong)] text-[var(--band-ink)]"><StepIcon className="size-4" strokeWidth={2.2} /></span>
                        {text}
                      </li>
                    ))}
                  </ol>
                  <p className="px-5 pb-4 text-[14px] leading-relaxed text-[var(--band-ink)]">{it.rule}</p>
                  {/* The stub, along its tear line: the last move is always paying. */}
                  <div className="wal-stub relative flex items-center justify-between gap-4 px-5 py-4">
                    {on && motion && (
                      <span
                        key={open} aria-hidden className="wal-fill absolute inset-x-0 bottom-0 h-[3px] origin-left bg-accent"
                        style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: playing ? "running" : "paused" }}
                        onAnimationEnd={() => setOpen((o) => (o + 1) % items.length)}
                      />
                    )}
                    <span className="flex items-center gap-3 text-[15px] font-semibold">
                      <span aria-hidden className="grid size-9 flex-none place-items-center rounded-full bg-buy text-white">{(() => { const L = last[0]; return <L className="size-4" strokeWidth={2.2} />; })()}</span>
                      {last[1].toLowerCase()}
                    </span>
                    <span className="text-right leading-tight"><span className="num block font-display text-[22px] font-extrabold">{on ? <NumberRoll key={open} rollIn text={it.price} /> : it.price}</span><span className="text-[12px] text-[var(--band-ink)]">example</span></span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
