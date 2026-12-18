"use client";

import { useState } from "react";
import Link from "@/components/ui/link";
import type { ActionState } from "@/lib/action-state";
import { useFormAction } from "@/lib/use-form-action";
import { MessageCircle } from "lucide-react";
import { answerOffer, close, confirm, offer, respond, withdraw } from "./actions";
import { cleanRupeesTyping, formatPaise, parseRupees } from "@/lib/money";
import { celebrate } from "@/components/moment";
import { Checkbox, Field, Input, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { HoldButton } from "@/components/ui/hold-button";
import { buttonClass } from "@/components/ui/button";
import { AmountChips, percentOff, roundRupees, type AmountChip } from "@/components/ui/amount-chips";

const WA = /^https:\/\/wa\.me\/\d{8,15}(\?text=[^\s]*)?$/;

/** Shows what the seller shared. Only genuine wa.me links become links; everything else is text. */
export function SharedContact({ text }: { text: string }) {
  return (
    <div className="rounded-[var(--radius-control)] bg-positive-soft px-4 py-3 text-[15px] text-positive-ink">
      {text.split("\n").map((line, i) =>
        WA.test(line) ? (
          <a key={i} href={line} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("dark", "sm", "my-1")}>
            Open WhatsApp chat
          </a>
        ) : (
          <p key={i} className="whitespace-pre-line">{line}</p>
        ),
      )}
    </div>
  );
}

// The page re-renders with the answer, so these forms are often gone before they could show anything:
// the big tick (components/moment.tsx) is set off here, as soon as the server says it worked.
const respondWithTick: typeof respond = async (prev, formData) => {
  const result = await respond(prev, formData);
  if (result.ok && formData.get("decision") !== "decline") {
    celebrate({ title: "It's a yes.", text: "Meet somewhere public. Ticket checked first, money after." });
  }
  return result;
};
const confirmWithTick: typeof confirm = async (prev, formData) => {
  const result = await confirm(prev, formData);
  if (result.ok && formData.get("outcome") === "completed") celebrate({ title: "Handed over.", text: "Recorded. One less ticket going to waste." });
  return result;
};

const BIG = "h-14! w-full rounded-[18px]! text-[16px]!";
const SMALL = "h-11 flex-1 rounded-[14px]! px-2! sm:h-11!";

export interface DockProps {
  inquiryId: string;
  role: "buyer" | "seller";
  otherName: string;
  hasWhatsapp: boolean;
  offers: OfferView[];
  agreedPricePaise: number | null;
  askingPricePaise: number;
  /** False when bargaining is closed: the conversation ended, a fixed price, or a paused listing. */
  canOffer: boolean;
  /** Seller only. False when the listing has ended or closed: then only Decline is left. */
  canAccept: boolean;
  canWithdraw: boolean;
}

/**
 * The bottom of an open request: one big button with the likeliest next step, the other choices small
 * under it. Countering and replying with a note take its place, so there is never more than one form.
 */
export function Dock({ inquiryId, role, otherName, hasWhatsapp, offers, agreedPricePaise, askingPricePaise, canOffer, canAccept, canWithdraw }: DockProps) {
  const { state: yes, form: yesForm } = useFormAction(respondWithTick);
  const { state: answered, form: answerForm } = useFormAction(answerOffer);
  const { state: sent, form: offerForm } = useFormAction(offer);
  const { state: gone, form: goneForm } = useFormAction(withdraw);
  const [mode, setMode] = useState<"main" | "offer" | "note">("main");
  // An offer that went through closes its own form, once.
  const [seen, setSeen] = useState(sent);
  if (seen !== sent) { setSeen(sent); if (sent.ok) setMode("main"); }
  // Kept here, so no error can ever turn "don't share my number" back on.
  const [share, setShare] = useState(true);
  const open = offers.find((o) => o.status === "open");
  const theirs = open && !open.mine ? open : null;
  const mine = open?.mine ? open : null;
  const error = [yes, answered, gone].find((x) => x.error)?.error;

  if (mode === "offer") {
    return <OfferForm inquiryId={inquiryId} form={offerForm} state={sent} theirs={theirs?.amountPaise ?? null} myLast={[...offers].reverse().find((o) => o.mine)?.amountPaise ?? null} askingPricePaise={askingPricePaise} role={role} onCancel={() => setMode("main")} />;
  }
  if (mode === "note") {
    return (
      <form {...yesForm} className="step-in flex flex-col gap-4">
        <input type="hidden" name="inquiryId" value={inquiryId} />
        <input type="hidden" name="decision" value="accept" />
        {theirs && <input type="hidden" name="shownOfferId" value={theirs.id} />}
        {yes.error && <Notice tone="error">{yes.error}</Notice>}
        {theirs && <p className="text-[14px]">This also agrees to their offer of <span className="num font-semibold">{formatPaise(theirs.amountPaise)}</span> a ticket.</p>}
        {hasWhatsapp
          ? <Checkbox id={`wa-${inquiryId}`} name="shareWhatsapp" checked={share} onChange={(e) => setShare(e.target.checked)} label="Share my WhatsApp" hint="Only this buyer sees it." />
          : <p className="text-[13px] text-muted"><Link href="/account" className="font-medium text-accent-strong underline">Add a WhatsApp number</Link> to share it in one tap next time.</p>}
        <Field label="Or a note with how to reach you" htmlFor={`note-${inquiryId}`} optional error={yes.fieldErrors?.note}>
          <Textarea id={`note-${inquiryId}`} name="note" rows={2} maxLength={200} placeholder="e.g. Insta @handle, or meet at the library steps 6pm" {...describedBy(`note-${inquiryId}`, yes.fieldErrors?.note)} />
        </Field>
        <div className="flex gap-2">
          <button type="button" className={buttonClass("ghost", "lg")} onClick={() => setMode("main")}>Back</button>
          <SubmitButton size="lg" variant="buy" className="flex-1" pendingLabel="Sharing…">{theirs ? `Accept at ${formatPaise(theirs.amountPaise)}` : "Share & accept"}</SubmitButton>
        </div>
      </form>
    );
  }

  const first = otherName.split(/\s+/)[0];
  const counter = canOffer && !mine && (
    <button type="button" onClick={() => setMode("offer")} className={buttonClass("secondary", "md", SMALL)}>{theirs ? "Counter" : role === "buyer" ? "Make an offer" : "Suggest a price"}</button>
  );
  return (
    <div className="flex flex-col gap-2.5">
      {error && <Notice tone="error">{error}</Notice>}
      {mine && (
        <form {...answerForm} className="flex items-center justify-between gap-3 text-[14px] text-muted">
          <input type="hidden" name="offerId" value={mine.id} />
          <span>waiting on {first} to reply to <span className="num font-semibold text-ink">{formatPaise(mine.amountPaise)}</span></span>
          <SubmitButton name="decision" value="withdraw" variant="ghost" size="sm" pendingLabel="…">Withdraw offer</SubmitButton>
        </form>
      )}
      {role === "seller" ? (
        !canAccept ? (
          <form {...yesForm} className="flex flex-col gap-2">
            <input type="hidden" name="inquiryId" value={inquiryId} />
            <p className="text-[14px] text-muted">This listing has ended, so you can&apos;t say yes. Decline so {first} isn&apos;t left waiting.</p>
            <SubmitButton name="decision" value="decline" variant="secondary" pendingLabel="Declining…">Decline</SubmitButton>
          </form>
        ) : (
          <>
            {hasWhatsapp ? (
              // One tap: yes, to their offer or the agreed price when there is one, and the number with it.
              // The button says exactly that before the tap; the server does both together.
              <form {...yesForm}>
                <input type="hidden" name="inquiryId" value={inquiryId} />
                <input type="hidden" name="decision" value="accept" />
                {theirs && <input type="hidden" name="shownOfferId" value={theirs.id} />}
                <input type="hidden" name="shareWhatsapp" value="on" />
                <SubmitButton travel variant="buy" size="lg" pendingLabel="Sharing…" className={BIG}>
                  {theirs ? `Take ${formatPaise(theirs.amountPaise)} & share WhatsApp` : agreedPricePaise !== null ? `Share WhatsApp · confirm ${formatPaise(agreedPricePaise)}` : "Say yes & share WhatsApp"}
                </SubmitButton>
              </form>
            ) : (
              <button type="button" className={buttonClass("buy", "lg", BIG)} onClick={() => setMode("note")}>Accept &amp; share contact</button>
            )}
            <div className="flex gap-2">
              {counter}
              {hasWhatsapp && <button type="button" className={buttonClass("secondary", "md", SMALL)} onClick={() => setMode("note")}>With a note</button>}
              <form {...yesForm} className="flex flex-1">
                <input type="hidden" name="inquiryId" value={inquiryId} />
                <SubmitButton name="decision" value="decline" variant="ghost" className={SMALL} pendingLabel="…">Decline</SubmitButton>
              </form>
            </div>
            <p className="text-center text-[12.5px] text-muted">Only {first} sees your number, and only after your yes.</p>
          </>
        )
      ) : (
        <>
          {theirs && (
            <form {...answerForm}>
              <input type="hidden" name="offerId" value={theirs.id} />
              <SubmitButton name="decision" value="accept" variant="buy" size="lg" className={BIG} pendingLabel="Locking it in…">Take {formatPaise(theirs.amountPaise)}</SubmitButton>
            </form>
          )}
          {!theirs && !mine && <p className="text-[14px] text-muted">{agreedPricePaise !== null ? `Price agreed. ${first} still has to say yes to the handover.` : `${first} hasn't answered yet. You'll see it here the moment they do.`}</p>}
          <div className="flex gap-2">
            {counter}
            {theirs && (
              <form {...answerForm} className="flex flex-1"><input type="hidden" name="offerId" value={theirs.id} /><SubmitButton name="decision" value="decline" variant="ghost" className={SMALL} pendingLabel="…">Pass</SubmitButton></form>
            )}
            {canWithdraw && (
              <form {...goneForm} className="flex flex-1"><input type="hidden" name="inquiryId" value={inquiryId} /><SubmitButton variant="ghost" className={SMALL} pendingLabel="…">Withdraw request</SubmitButton></form>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/** A price in one or two taps: the sensible ones as chips, or type your own. The button says what it sends. */
function OfferForm({ inquiryId, form, state, theirs, myLast, askingPricePaise, role, onCancel }: {
  inquiryId: string; form: ReturnType<typeof useFormAction>["form"]; state: ActionState; theirs: number | null; myLast: number | null; askingPricePaise: number; role: "buyer" | "seller"; onCancel: () => void;
}) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(state); // an error from an earlier try isn't about this one
  const fe = state.fieldErrors ?? {};
  const fresh = state !== wrong || Boolean(text);
  const standing = myLast ?? (role === "seller" ? askingPricePaise : null);
  const chips: AmountChip[] = [];
  if (theirs !== null && standing !== null) {
    const half = roundRupees((theirs + standing) / 2);
    if (half !== theirs && half !== standing && half <= askingPricePaise) chips.push({ label: "Meet halfway", paise: half });
  }
  for (const c of percentOff(askingPricePaise, [5, 10, 15])) if (chips.length < 3 && !chips.some((x) => x.paise === c.paise) && (theirs === null || (role === "seller" ? c.paise > theirs : c.paise < theirs))) chips.push(c);
  const id = `amount-${inquiryId}`;
  const paise = parseRupees(text);
  return (
    <form {...form} noValidate className="step-in flex flex-col gap-3">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      {state.error && fresh && <Notice tone="error">{state.error}</Notice>}
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="text-[14px] font-semibold">{theirs !== null ? "Or counter with" : "Your offer"} (₹) <span className="font-normal text-muted">a ticket</span></label>
        <span className="text-[13px] text-muted">asking {formatPaise(askingPricePaise)}</span>
      </div>
      {chips.length > 0 && <AmountChips grid chips={chips} value={text} onPick={(v) => { setText(v); setWrong(state); }} label="Quick amounts" />}
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[22px] font-semibold text-muted">₹</span>
        <Input id={id} name="amount" inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(cleanRupeesTyping(e.target.value))} className="num h-14! rounded-[16px] pl-10 text-[24px] font-bold" {...describedBy(id, fe.amount)} />
      </div>
      {fe.amount && <p id={`${id}-error`} role="alert" className="text-[13px] font-medium text-negative">{fe.amount}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost", "lg")}>Back</button>
        <SubmitButton size="lg" variant="buy" className="flex-1" pendingLabel="Sending…">{theirs !== null ? "Counter" : "Offer"}{paise ? ` ${formatPaise(paise)}` : ""}</SubmitButton>
      </div>
    </form>
  );
}

/** The seller's way out of an accepted deal that isn't happening. */
export function CloseAction({ inquiryId }: { inquiryId: string }) {
  const { state, form } = useFormAction(close);
  if (state.ok) return <span className="text-sm text-muted">{state.message}</span>;
  return (
    <form {...form} className="flex items-center gap-2">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <SubmitButton variant="ghost" size="sm" pendingLabel="…">Close conversation</SubmitButton>
      {state.error && <span className="text-[13px] text-negative">{state.error}</span>}
    </form>
  );
}

const OUTCOMES = [
  ["completed", "Done, ticket handed over"],
  ["not_completed", "Didn't happen"],
  ["disputed", "Something went wrong"],
] as const;

export function OutcomeForm({ inquiryId }: { inquiryId: string }) {
  const { state, form } = useFormAction(confirmWithTick);
  if (state.ok) return <Notice tone="success">{state.message}</Notice>;
  return (
    <form {...form} className="flex flex-col gap-3">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <p className="text-sm font-medium">How did it go?</p>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <div className="flex flex-wrap gap-2">
        {OUTCOMES.map(([value, label]) => <HoldButton key={value} name="outcome" value={value} variant={value === "completed" ? "buy" : "secondary"} size="sm">{label}</HoldButton>)}
      </div>
      <p className="text-[13px] text-muted">Press and hold the one that fits. You can&apos;t change it afterwards.</p>
      <p className="text-[12px] text-muted">Private. Only counted in anonymous totals. If you got scammed, also report the listing or user.</p>
    </form>
  );
}

export interface OfferView {
  id: string;
  amountPaise: number;
  status: "open" | "accepted" | "declined" | "superseded" | "withdrawn";
  mine: boolean;
}

/** One tap into WhatsApp with the other person, the first message already written (and signed by ResTix). */
export function WhatsAppButton({ href, preview, name }: { href: string; preview: string; name: string }) {
  return (
    <div>
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("buy", "lg", BIG)}><MessageCircle className="size-5" aria-hidden /> WhatsApp {name}</a>
      <details className="mt-1 text-[13px] text-muted">
        <summary className="inline-flex min-h-9 cursor-pointer list-none items-center underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">Your first message is already written. See it</summary>
        <p className="rounded-[14px] bg-raised px-3.5 py-2.5 whitespace-pre-line text-ink-soft">{preview}</p>
      </details>
    </div>
  );
}
