"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, MessageCircle, PartyPopper, Ribbon, Tag, Users } from "lucide-react";

/** How long each step plays on its own. */
const STEP_MS = 3800;
const REDUCE = "(prefers-reduced-motion: reduce)";
const onMotionChange = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const STEPS = [
  { title: "List it in a minute.", body: "Pick the event, tap a price or slide to it. Everything else is optional." },
  { title: "Requests roll in.", body: "Verified students ask, or make an offer. You see their name, never their email." },
  { title: "One tap to say yes.", body: "Take the offer and share your WhatsApp in the same tap. Until then, your number stays hidden." },
  { title: "Swap. Keep the cash.", body: "Meet somewhere public or send it over, check it, pay each other. ResTix takes nothing." },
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
  const [held, setHeld] = useState(false);
  const motion = useSyncExternalStore(onMotionChange, () => !window.matchMedia(REDUCE).matches, () => false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  const playing = motion && inView && !held;
  const go = (i: number) => setActive((i + STEPS.length) % STEPS.length);

  return (
    <div
      ref={root}
      className="mt-10 grid items-center gap-8 md:mt-14 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:gap-14"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(false)}
    >
      <div className="flex flex-col gap-5">
        {/* Four bars, like stories: the current one fills, and its end moves things on. */}
        <div role="tablist" aria-label="How it works, step by step" className="grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => (
            <button
              key={s.title}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-controls="how-screen"
              onClick={() => go(i)}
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
                0{i + 1}
              </span>
            </button>
          ))}
        </div>
        <div className="grid">
          {STEPS.map((s, i) => (
            <div key={s.title} aria-hidden={i !== active} data-on={i === active} className="how-copy [grid-area:1/1]">
              <h3 className="font-display text-[clamp(1.9rem,4vw,3rem)] leading-[1] font-extrabold tracking-[-0.03em]">{s.title}</h3>
              <p className="mt-3 max-w-[38ch] text-[16px] leading-relaxed text-white/70 sm:text-[17px]">{s.body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* The phone: the app's own pieces, replayed for each step. */}
      <div aria-hidden className="mx-auto w-full max-w-[20rem]">
        <div className="rounded-[38px] border border-white/15 bg-[#1b1b1f] p-2.5">
          <div id="how-screen" className="relative h-[25rem] overflow-hidden rounded-[30px] bg-[#f9fafb] text-[#111827]">
            <div className="flex items-center justify-between px-5 pt-3 text-[11px] font-semibold text-[#5f6672]">
              <span>restix</span>
              <span className="h-1.5 w-12 rounded-full bg-[#e5e7eb]" />
            </div>
            <div key={active} className="how-screen absolute inset-x-0 top-9 bottom-0 px-4 pb-4">
              {active === 0 && <ListScreen />}
              {active === 1 && <RequestScreen />}
              {active === 2 && <AcceptScreen />}
              {active === 3 && <DoneScreen />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ListScreen() {
  return (
    <div className="flex h-full flex-col gap-3">
      <p className="how-in font-display text-[20px] font-extrabold tracking-[-0.02em]">Sell a ticket</p>
      <div className="how-in flex items-center gap-2 rounded-[14px] bg-[#e0f2fe] p-2.5" style={{ "--d": "80ms" } as React.CSSProperties}>
        <span className="grid size-10 place-items-center rounded-[10px] bg-[#bae6fd] font-display text-[15px] font-extrabold leading-none">12</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold">Fest night</span>
          <span className="flex items-center gap-1 text-[11px] text-[#0c4a6e]"><Ribbon className="size-3" /> Wristband · Day pass</span>
        </span>
      </div>
      <div className="how-in" style={{ "--d": "160ms" } as React.CSSProperties}>
        <p className="text-[11px] font-medium text-[#5f6672]">Price</p>
        <p className="mt-1 rounded-[10px] border border-[#d1d5db] bg-white px-3 py-2 font-display text-[22px] font-extrabold tracking-[-0.02em]">
          ₹<span className="how-price">600</span>
        </p>
      </div>
      <div className="how-in flex gap-1.5" style={{ "--d": "240ms" } as React.CSSProperties}>
        <span className="rounded-full border border-[#e5e7eb] bg-white px-2.5 py-1 text-[11px] font-medium">Face value ₹800</span>
        <span className="how-chip rounded-full border px-2.5 py-1 text-[11px] font-medium">25% under ₹600</span>
      </div>
      {/* The slider, its thumb gliding from face value down to the price. */}
      <div className="how-in relative mt-1 [container-type:inline-size]" style={{ "--d": "320ms" } as React.CSSProperties}>
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          <span className="h-full w-[27%] bg-[#4ade80]" />
          <span className="h-full w-[18%] bg-[#86efac]" />
          <span className="h-full w-[9%] bg-[#d1d5db]" />
          <span className="h-full w-[18%] bg-[#fdba74]" />
          <span className="h-full flex-1 bg-[#f87171]" />
        </div>
        <span className="how-thumb absolute top-1/2 left-0 size-5 rounded-full border-[3px] border-white bg-[#111827] shadow-[0_0_0_1px_#d1d5db]" />
      </div>
      <p className="how-in text-[11px] font-medium text-[#15803d]" style={{ "--d": "400ms" } as React.CSSProperties}>25% under face value. This will go fast.</p>
      <span className="how-in mt-auto rounded-[10px] bg-[#b8336a] py-2.5 text-center text-[13px] font-semibold text-white" style={{ "--d": "480ms" } as React.CSSProperties}>Publish listing</span>
    </div>
  );
}

function RequestScreen() {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <p className="how-in font-display text-[20px] font-extrabold tracking-[-0.02em]">Inquiries</p>
      {[
        { name: "Aarav", text: "wants 2 · offers ₹550 each", d: "100ms", offer: true },
        { name: "Diya", text: "wants 1 · asks for ₹600", d: "500ms", offer: false },
      ].map((r) => (
        <div key={r.name} className="how-pop flex flex-col gap-2 rounded-[16px] border border-[#e5e7eb] bg-white p-3" style={{ "--d": r.d } as React.CSSProperties}>
          <p className="flex items-center gap-2 text-[13px]">
            <span className="grid size-7 place-items-center rounded-full bg-[#fdf2f7] text-[12px] font-bold text-[#6b1d3e]">{r.name[0]}</span>
            <span><b>{r.name}</b> {r.text}</span>
          </p>
          {r.offer && (
            <p className="flex items-center gap-1.5 text-[11px]">
              <span className="rounded-l-[6px] bg-[#f3f4f6] px-2 py-1">Aarav</span>
              <span className="-ml-1.5 rounded-r-full bg-[#e5e7eb] py-1 pr-2.5 pl-2 font-semibold">₹550</span>
              <span className="text-[#5f6672]">· verified college email</span>
            </p>
          )}
        </div>
      ))}
      <p className="how-in mt-auto flex items-center gap-1.5 text-[11px] text-[#5f6672]" style={{ "--d": "900ms" } as React.CSSProperties}>
        <Users className="size-3.5" /> Names only. Emails and numbers stay private.
      </p>
    </div>
  );
}

function AcceptScreen() {
  return (
    <div className="flex h-full flex-col gap-2.5">
      <p className="how-in font-display text-[20px] font-extrabold tracking-[-0.02em]">Aarav · ₹550 each</p>
      <div className="how-in rounded-[16px] border border-[#e5e7eb] bg-white p-3 text-[12px] text-[#5f6672]" style={{ "--d": "80ms" } as React.CSSProperties}>
        &ldquo;Hey! Can we meet at the main gate at 6?&rdquo;
      </div>
      <span className="how-press relative mt-1 flex items-center justify-center gap-2 overflow-hidden rounded-[12px] bg-[#166534] py-3 text-[13px] font-semibold text-white" style={{ "--d": "250ms" } as React.CSSProperties}>
        <Tag className="size-4" /> Take ₹550 &amp; share WhatsApp
        <span className="how-ripple absolute top-1/2 left-1/2 size-10 rounded-full bg-white/40" />
      </span>
      <p className="how-in text-center text-[11px] text-[#5f6672]" style={{ "--d": "350ms" } as React.CSSProperties}>Only Aarav sees your number.</p>
      <div className="how-pop mt-auto flex flex-col gap-2 rounded-[16px] bg-[#dcfce7] p-3" style={{ "--d": "1300ms" } as React.CSSProperties}>
        <p className="text-[12px] font-semibold text-[#14532d]">Deal. Agreed at ₹550 a ticket.</p>
        <span className="flex items-center justify-center gap-2 rounded-[10px] bg-[#166534] py-2 text-[12px] font-semibold text-white">
          <MessageCircle className="size-4" /> WhatsApp Aarav
        </span>
      </div>
    </div>
  );
}

function DoneScreen() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
      <span className="how-pop relative grid size-16 place-items-center rounded-full bg-[#dcfce7] text-[#166534]" style={{ "--d": "60ms" } as React.CSSProperties}>
        <PartyPopper className="size-8" />
      </span>
      <p className="how-in font-display text-[24px] leading-none font-extrabold tracking-[-0.03em]" style={{ "--d": "180ms" } as React.CSSProperties}>Handed over.</p>
      <span className="how-in flex items-center gap-1.5 rounded-full bg-[#dcfce7] px-3 py-1.5 text-[12px] font-semibold text-[#14532d]" style={{ "--d": "300ms" } as React.CSSProperties}>
        <Check className="size-3.5" strokeWidth={2.5} /> Last ticket, so the listing is sold
      </span>
      <div className="how-in mt-3 grid w-full grid-cols-2 gap-2" style={{ "--d": "460ms" } as React.CSSProperties}>
        <span className="rounded-[14px] border border-[#e5e7eb] bg-white py-3">
          <span className="block font-display text-[26px] leading-none font-extrabold">₹1,100</span>
          <span className="text-[11px] text-[#5f6672]">to you, in person</span>
        </span>
        <span className="rounded-[14px] border border-[#e5e7eb] bg-white py-3">
          <span className="block font-display text-[26px] leading-none font-extrabold">₹0</span>
          <span className="text-[11px] text-[#5f6672]">to ResTix, ever</span>
        </span>
      </div>
    </div>
  );
}
