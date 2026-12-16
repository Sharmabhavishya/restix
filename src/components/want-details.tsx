"use client";

import { useState, useTransition } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { saveWant } from "@/app/(app)/events/actions";
import { cleanRupeesTyping, paiseToInput } from "@/lib/money";
import { playTap } from "@/lib/sound";
import { AlertsSwitch } from "./alerts-switch";
import { buttonClass } from "./ui/button";

/** After "I want a ticket": how many, and up to what price. Sellers see the totals, never who. */
export function WantDetails({ eventId, quantity, maxPricePaise, alertsOn, mail }: { eventId: string; quantity: number; maxPricePaise: number | null; alertsOn: boolean; mail: boolean }) {
  const [n, setN] = useState(quantity);
  const [max, setMax] = useState(maxPricePaise === null ? "" : paiseToInput(maxPricePaise));
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const step = (d: number) => { setN((x) => Math.min(10, Math.max(1, x + d))); setSaved(false); playTap(); };
  const save = () => start(async () => {
    const r = await saveWant(eventId, n, max).catch(() => ({ ok: false, error: "That didn't save. Try again." }));
    setSaved(r.ok); setError(r.ok ? null : r.error ?? "That didn't save.");
  });
  return (
    <section aria-labelledby="want-heading" className="rounded-[20px] border border-accent-track bg-accent-soft p-5">
      <h2 id="want-heading" className="font-display text-[22px] leading-tight font-extrabold tracking-[-0.03em]">you&apos;re looking</h2>
      <p className="mt-1 text-[14px] text-ink-soft">Say how many and your top price. Sellers see the totals, never your name.</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">Tickets</span>
        <span className="flex items-center gap-1">
          <button type="button" onClick={() => step(-1)} disabled={n <= 1} className="grid size-11 place-items-center rounded-full border border-control bg-surface disabled:opacity-40"><Minus className="size-4" aria-hidden /><span className="sr-only">One fewer</span></button>
          <span aria-live="polite" className="num w-10 text-center font-display text-[22px] font-extrabold">{n}</span>
          <button type="button" onClick={() => step(1)} disabled={n >= 10} className="grid size-11 place-items-center rounded-full border border-control bg-surface disabled:opacity-40"><Plus className="size-4" aria-hidden /><span className="sr-only">One more</span></button>
        </span>
      </div>
      <label className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">Up to, each</span>
        <span className="flex h-12 w-36 items-center rounded-[12px] border border-control bg-surface px-3 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent-track">
          <span aria-hidden className="text-[17px] font-semibold text-muted">₹</span>
          <input value={max} onChange={(e) => { setMax(cleanRupeesTyping(e.target.value)); setSaved(false); }} inputMode="numeric" placeholder="any" style={{ outline: "none" }} className="num h-full min-w-0 flex-1 bg-transparent pl-1 text-right text-[18px] font-semibold placeholder:font-normal placeholder:text-placeholder" />
        </span>
      </label>
      {error && <p role="alert" className="mt-2 text-[13px] font-medium text-negative">{error}</p>}
      <button type="button" onClick={save} disabled={pending} className={buttonClass("dark", "md", "mt-4 w-full")}>{saved ? <><Check className="size-4" strokeWidth={3} aria-hidden /> Saved</> : pending ? "Saving…" : "Save"}</button>
      {mail && <div className="mt-4 border-t border-accent-track pt-4"><AlertsSwitch on={alertsOn} title="Email me when one's up" sub="To your college email" /></div>}
    </section>
  );
}
