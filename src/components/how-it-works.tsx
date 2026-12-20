"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { Lock, MessageCircle, Tag, Users } from "lucide-react";
import { photosFor } from "@/lib/event-photos";
import { CLIPS } from "./landing-photos";
import { LoopVideo } from "./loop-video";
import { playDone, playTap } from "@/lib/sound";
import { SoundToggle } from "./sound-toggle";

/** How long each step plays on its own. */
const STEP_MS = 4800;
const REDUCE = "(prefers-reduced-motion: reduce)";
const onMotionChange = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const STEPS = [
  { title: "List it in a minute.", body: "Pick the event, slide to a price. You see how it compares before anyone else does." },
  { title: "Requests roll in.", body: "From college accounts only. You see their name and how many handovers they've done, never an email." },
  { title: "One tap to say yes.", body: "Take the offer and share your WhatsApp in the same tap. Only that person gets it." },
  { title: "Meet. Check. Swap.", body: "Somewhere public. Look at the ticket, then pay each other. ResTix takes nothing." },
] as const;

/**
 * The landing's "how it works": the four moves as story-style tabs beside a phone that plays each
 * one with the app's real pieces (price slider, offer chips, the one-tap accept, the sold state).
 * It plays on its own while on screen and holds under a cursor; tap a step to jump. With reduced
 * motion it doesn't play on its own and the screens don't animate.
 */
export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [arrived, setArrived] = useState(false); // the first screen plays when it is first seen, not at page load
  const [held, setHeld] = useState(false);
  const motion = useSyncExternalStore(onMotionChange, () => !window.matchMedia(REDUCE).matches, () => false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { setInView(e.isIntersecting); if (e.isIntersecting) setArrived(true); }, { threshold: 0.3 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  const playing = motion && inView && !held;
  const go = (i: number) => setActive((i + STEPS.length) % STEPS.length);
  // Sound only answers a tap; the steps that play by themselves stay silent.
  const pick = (i: number) => {
    go(i);
    if (i === STEPS.length - 1) playDone(); else playTap();
  };

  return (
    <div
      ref={root}
      className="mt-7 grid items-center gap-4 md:mt-14 md:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] md:gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
    >
      <div className="flex flex-col gap-3 md:gap-6">
        {/* Four bars, like stories: the current one fills, and its end moves things on. */}
        <div role="tablist" aria-label="How it works, step by step" className="grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-controls="how-screen"
              onClick={() => pick(i)}
              className="group/bar flex flex-col gap-2 py-2 text-left"
            >
              <span className="relative block h-1.5 overflow-hidden rounded-full bg-white/15">
                {i < active && <span className="absolute inset-0 bg-white" />}
                {i === active && (
                  motion ? (
                    <span
                      key={active}
                      className="how-fill absolute inset-0 origin-left bg-white"
                      style={{ animationDuration: `${STEP_MS}ms`, animationPlayState: playing ? "running" : "paused" }}
                      onAnimationEnd={() => go(active + 1)}
                    />
                  ) : (
                    <span className="absolute inset-0 bg-white" />
                  )
                )}
              </span>
              <span className={`num text-[13px] font-semibold transition-colors ${i === active ? "text-white" : "text-white/45 group-hover/bar:text-white/75"}`}>
                {i + 1}
              </span>
            </button>
          ))}
        </div>
        <div className="grid">
          {STEPS.map((s, i) => (
            <div key={s.title} aria-hidden={i !== active} data-on={i === active} className="how-copy [grid-area:1/1]">
              <h3 className="font-display text-[clamp(1.75rem,5.4vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.04em] text-balance">{s.title}</h3>
              <p className="mt-2.5 max-w-[38ch] text-[15px] leading-relaxed md:mt-5 text-white/70 sm:text-[18px]">{s.body}</p>
            </div>
          ))}
        </div>
        <SoundToggle className="self-start text-white/70 hover:text-white max-md:hidden" />
      </div>

      {/* The phone: the app's own pieces, replayed for each step. */}
      <div aria-hidden className="relative isolate w-full overflow-hidden rounded-[32px] px-4 py-4 sm:px-10 sm:py-10 lg:py-12">
        <LoopVideo src={CLIPS.handsUp.src} poster={CLIPS.handsUp.poster} className="absolute inset-0 -z-20" />
        <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(20_5_13/0.75),rgb(107_29_62/0.35))]" />
        <div className="mx-auto w-full max-w-[19rem] lg:max-w-[21.5rem]">
        <div className="rounded-[38px] border border-white/15 bg-[#26272c] p-2.5">
          <div id="how-screen" className="relative h-[25.5rem] overflow-hidden md:h-[27.5rem] lg:h-[31rem] rounded-[30px] bg-ground text-ink">
            <div className="flex items-center justify-between px-5 pt-3 text-[11px] font-semibold text-muted">
              <span>restix · example</span>
              <span className="h-1.5 w-12 rounded-full bg-active" />
            </div>
            <div key={`${active}-${arrived}`} className="how-screen absolute inset-x-0 top-9 bottom-0 px-4 pb-4">
              {active === 0 && <ListScreen />}
              {active === 1 && <RequestScreen />}
              {active === 2 && <AcceptScreen />}
              {active === 3 && <DoneScreen />}
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

/** The event as a ticket with its photo, small enough for the phone. */
function MiniTicket({ price, note }: { price: ReactNode; note: ReactNode }) {
  return (
    <div className="how-in overflow-hidden rounded-[18px] bg-[light-dark(#fdeef5,#2a1620)]" style={{ "--d": "80ms" } as CSSProperties}>
      <span className="relative block h-24"><Image src={photosFor("fest")[0]} alt="" fill sizes="300px" className="object-cover" /><span className="absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.75),transparent_70%)]" />
        <span className="absolute bottom-2 left-3 font-display text-[19px] leading-none font-extrabold tracking-[-0.03em] text-white">Fest night</span>
        <span className="absolute top-2 left-3 rounded-[8px] border border-control bg-surface px-2 py-1 text-[11px] leading-none font-extrabold text-ink">Sat</span></span>
      <span className="flex items-center justify-between gap-2 border-t-2 border-dashed border-[light-dark(#f0bcd3,#5a2740)] px-3 py-2.5"><span className="text-[11px] leading-tight text-muted">{note}</span><span className="num font-display text-[24px] leading-none font-extrabold tracking-[-0.03em]">{price}</span></span>
    </div>
  );
}

function ListScreen() {
  return (
    <div className="flex h-full flex-col gap-3">
      <MiniTicket price={<>₹<span className="how-price">600</span></>} note={<>Wristband · Day pass<br />2 tickets</>} />
      <div className="how-in flex gap-1.5" style={{ "--d": "240ms" } as CSSProperties}>
        <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium">Face value ₹800</span>
        <span className="how-chip rounded-full border px-2.5 py-1 text-[11px] font-medium">25% under ₹600</span>
      </div>
      <div className="how-in relative mt-1 [container-type:inline-size]" style={{ "--d": "320ms" } as CSSProperties}>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          <span className="h-full w-[27%] bg-[#4ade80]" /><span className="h-full w-[18%] bg-[#86efac]" /><span className="h-full w-[9%] bg-[var(--color-control)]" /><span className="h-full w-[18%] bg-[#fdba74]" /><span className="h-full flex-1 bg-[#f87171]" />
        </div>
        <span className="how-thumb absolute top-1/2 left-0 size-6 rounded-full border-[4px] border-surface bg-ink shadow-[0_0_0_1px_var(--color-control)]" />
      </div>
      <p className="how-in text-[12px] font-semibold text-price-low" style={{ "--d": "400ms" } as CSSProperties}>25% under face value.</p>
      <p className="how-in flex items-center gap-1.5 rounded-[10px] bg-sticker px-2.5 py-2 text-[12px] font-semibold text-sticker-ink" style={{ "--d": "2000ms" } as CSSProperties}><Users className="size-3.5" /> 4 people looking would pay this</p>
      <span className="how-in mt-auto rounded-[12px] bg-accent py-3 text-center text-[14px] font-semibold text-white" style={{ "--d": "480ms" } as CSSProperties}>Publish listing</span>
    </div>
  );
}

function Person({ name, text, delay, children }: { name: string; text: string; delay: string; children?: ReactNode }) {
  return (
    <div className="how-pop flex flex-col gap-2.5 rounded-[18px] border border-border bg-surface p-3" style={{ "--d": delay } as CSSProperties}>
      <p className="flex items-center gap-2.5 leading-tight">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-accent-track text-[14px] font-bold text-accent-ink">{name[0]}</span>
        <span className="min-w-0"><b className="text-[14px]">{name}</b><span className="block text-[11px] font-semibold text-positive">{text}</span></span>
      </p>
      {children}
    </div>
  );
}

function RequestScreen() {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <p className="how-in font-display text-[22px] font-extrabold tracking-[-0.03em]">your move</p>
      <Person name="Aarav" text="3 handovers done" delay="100ms">
        <span className="self-start rounded-[14px] rounded-bl-[4px] bg-raised px-3 py-2 text-[12px]">Need 2! Would you take ₹550?</span>
        <span className="flex gap-1.5"><span className="flex-1 rounded-[9px] bg-buy py-2 text-center text-[12px] font-semibold text-white">Take ₹550</span><span className="rounded-[9px] border border-control px-3 py-2 text-[12px] font-semibold">Counter</span></span>
      </Person>
      <Person name="Diya" text="1 handover done" delay="900ms">
        <span className="self-start rounded-[14px] rounded-bl-[4px] bg-raised px-3 py-2 text-[12px]">Hey, still up? I&apos;ll take one</span>
      </Person>
      <p className="how-in mt-auto flex items-center gap-1.5 text-[11px] text-muted" style={{ "--d": "1500ms" } as CSSProperties}><Lock className="size-3.5" /> They don&apos;t have your number yet.</p>
    </div>
  );
}

function AcceptScreen() {
  return (
    <div className="flex h-full flex-col gap-3">
      <MiniTicket price="₹550" note={<>Aarav wants 2<br />agreed each</>} />
      <span className="how-press relative flex items-center justify-center gap-2 overflow-hidden rounded-[12px] bg-buy py-3.5 text-[13px] font-semibold text-white" style={{ "--d": "250ms" } as CSSProperties}>
        <Tag className="size-4" /> Take ₹550 &amp; share WhatsApp
        <span className="how-ripple absolute top-1/2 left-1/2 size-10 rounded-full bg-white/40" />
      </span>
      <ol className="how-in grid grid-cols-3 gap-1.5" style={{ "--d": "350ms" } as CSSProperties}>
        {["Asked", "Said yes", "Handed over"].map((t, i) => <li key={t} className="text-[10px] font-semibold text-muted"><span className={`mb-1 block h-1.5 rounded-full ${i < 2 ? "bg-positive" : "bg-active"}`} />{t}</li>)}
      </ol>
      <div className="how-pop mt-auto flex flex-col gap-2 rounded-[18px] bg-positive-soft p-3" style={{ "--d": "1300ms" } as CSSProperties}>
        <p className="text-[12px] font-semibold text-positive-ink">It&apos;s a yes. Only Aarav has your number.</p>
        <span className="flex items-center justify-center gap-2 rounded-[10px] bg-buy py-2.5 text-[12px] font-semibold text-white"><MessageCircle className="size-4" /> WhatsApp Aarav</span>
      </div>
    </div>
  );
}

function DoneScreen() {
  return (
    <div className="relative flex h-full flex-col gap-3">
      <MiniTicket price="₹550" note={<>Library steps<br />6 pm</>} />
      <ul className="flex flex-col gap-2">
        {["Right event, right date", "Band uncut, never worn", "Paid, in person"].map((t, i) => (
          <li key={t} className="how-pop flex items-center gap-2.5 rounded-[14px] border border-border bg-surface px-3 py-2.5 text-[13px] font-semibold" style={{ "--d": `${500 + i * 480}ms` } as CSSProperties}>
            <span className="grid size-6 flex-none place-items-center rounded-full bg-buy text-white"><svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 13 4.5 4.5L19 7.5" /></svg></span>{t}
          </li>
        ))}
      </ul>
      <div className="how-yes mt-auto grid w-full grid-cols-2 gap-2 text-center">
        <span className="rounded-[14px] bg-positive-soft py-2.5 text-positive-ink"><span className="block font-display text-[24px] leading-none font-extrabold">₹1,100</span><span className="text-[11px]">to you, in person</span></span>
        <span className="rounded-[14px] border border-border bg-surface py-2.5"><span className="block font-display text-[24px] leading-none font-extrabold">₹0</span><span className="text-[11px] text-muted">to ResTix, ever</span></span>
      </div>
    </div>
  );
}
