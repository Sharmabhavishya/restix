"use client";

import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { listingAction, setPrice } from "../listings/actions";
import { HoldButton } from "@/components/ui/hold-button";
import { NumberRoll } from "@/components/ui/number-roll";
import { Switch } from "@/components/ui/switch";
import { cleanRupeesTyping, formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { playDone, playTap } from "@/lib/sound";
import { useFormAction } from "@/lib/use-form-action";
import { buttonClass } from "@/components/ui/button";

const OFFLINE = "That didn't save. Check your connection.";

/** On sale or paused, as a switch. */
export function LiveSwitch({ listingId, version, live }: { listingId: string; version: number; live: boolean }) {
  const [on, setOn] = useState(live);
  const [from, setFrom] = useState(live);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (from !== live) { setFrom(live); setOn(live); } // the page has news
  const flip = (next: boolean) => {
    setOn(next); setError(null); playTap();
    start(async () => {
      const data = new FormData();
      data.set("listingId", listingId); data.set("version", String(version)); data.set("action", next ? "resume" : "pause");
      const r = await listingAction({}, data).catch(() => ({ ok: false, error: OFFLINE }));
      if (!r.ok) { setOn(!next); setError(r.error ?? OFFLINE); }
    });
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2.5">
      <Switch on={on} onChange={flip} disabled={pending} label="On sale" />
      <span className="text-[14px] font-semibold text-ink">{on ? "Live" : "Paused"}</span>
      {error && <span role="alert" className="text-[13px] font-medium text-negative">{error}</span>}
    </span>
  );
}

/** The price, changed where it stands: tap it, nudge it or type it, save. */
export function PriceEdit({ listingId, version, pricePaise, quantity, canEdit }: { listingId: string; version: number; pricePaise: number; quantity: number; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const typed = parseRupees(text);
  const nudge = (by: number) => { playTap(); setText(paiseToInput(Math.max(1000, (typed ?? pricePaise) + by))); };
  const save = () => {
    if (typed === pricePaise) { setEditing(false); return; }
    setError(null);
    start(async () => {
      const r = await setPrice(listingId, version, text).catch(() => ({ ok: false, error: OFFLINE }));
      if (r.ok) { playDone(); setEditing(false); } else setError(r.error ?? OFFLINE);
    });
  };
  if (!editing) {
    return (
      <div className="max-sm:flex max-sm:w-full max-sm:items-end max-sm:gap-3 sm:text-right">
        <p className="num font-display text-[clamp(1.9rem,4vw,2.6rem)] leading-none font-extrabold tracking-[-0.045em]"><NumberRoll text={formatPaise(pricePaise)} /></p>
        <p className="mt-1 flex-1 text-[13px] text-[var(--band-ink)]">{quantity > 1 ? `each · ${quantity} tickets` : "1 ticket"}</p>
        {canEdit && <button type="button" onClick={() => { playTap(); setText(paiseToInput(pricePaise)); setError(null); setEditing(true); }} className="tap mt-1 text-[14px] font-semibold text-accent-strong underline-offset-4 hover:underline">Change price</button>}
      </div>
    );
  }
  return (
    <form className="ask-in w-full sm:w-[17rem]" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <div className="flex items-center gap-1.5 rounded-[20px] bg-[var(--band-strong)] p-1.5">
        <button type="button" onClick={() => nudge(-5000)} className="grid size-12 flex-none place-items-center rounded-[15px] bg-surface active:scale-95"><Minus className="size-4" aria-hidden /><span className="sr-only">₹50 less</span></button>
        <label className="relative min-w-0 flex-1"><span className="sr-only">New price</span>
          <span aria-hidden className="pointer-events-none absolute top-1/2 left-1 -translate-y-1/2 text-[20px] font-bold text-[var(--band-ink)]">₹</span>
          <input autoFocus value={text} onChange={(e) => setText(cleanRupeesTyping(e.target.value))} inputMode="decimal" autoComplete="off" className="num h-12 w-full bg-transparent pl-5 text-center font-display text-[26px] font-extrabold tracking-[-0.03em] outline-none!" />
        </label>
        <button type="button" onClick={() => nudge(5000)} className="grid size-12 flex-none place-items-center rounded-[15px] bg-surface active:scale-95"><Plus className="size-4" aria-hidden /><span className="sr-only">₹50 more</span></button>
      </div>
      {error && <p role="alert" className="mt-2 text-[13px] font-medium text-negative">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={() => setEditing(false)} className={buttonClass("ghost", "md")}>Cancel</button>
        <button type="submit" disabled={pending || !typed} className={buttonClass("buy", "md", "flex-1")}>{pending ? "Saving…" : typed ? `Save ${formatPaise(typed)}` : "Save"}</button>
      </div>
    </form>
  );
}

/** Sold somewhere else: held, because it can't be undone. */
export function SoldHold({ listingId, version }: { listingId: string; version: number }) {
  const { state, form } = useFormAction(listingAction);
  return (
    <form {...form} className="contents">
      <input type="hidden" name="listingId" value={listingId} /><input type="hidden" name="version" value={version} />
      <HoldButton name="action" value="mark_sold" variant="ghost" className="rounded-full!">{"Hold: it's sold"}</HoldButton>
      {state.error && <span role="alert" className="text-[13px] font-medium text-negative">{state.error}</span>}
    </form>
  );
}
