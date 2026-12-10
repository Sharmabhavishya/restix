"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { initialState } from "@/lib/action-state";
import { MessageCircle } from "lucide-react";
import { answerOffer, close, confirm, offer, respond, withdraw } from "./actions";
import { cleanRupeesTyping, formatPaise } from "@/lib/money";
import { Confetti } from "@/components/confetti";
import { Checkbox, Field, Input, Textarea, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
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

export function RespondForm({
  inquiryId, hasWhatsapp, theirOfferPaise, theirOfferId = null, agreedPricePaise = null, buyerName = "the buyer", canAccept = true,
}: {
  inquiryId: string;
  hasWhatsapp: boolean;
  theirOfferPaise: number | null;
  /** The open offer shown on the button; the server accepts that one only, or refuses if it changed. */
  theirOfferId?: string | null;
  /** False when the listing has ended or closed: only Decline is offered. */
  canAccept?: boolean;
  /** A price both sides already agreed (the buyer took the seller's counter). */
  agreedPricePaise?: number | null;
  buyerName?: string;
}) {
  const [state, action] = useActionState(respond, initialState);
  const [mode, setMode] = useState<"idle" | "accept">("idle");
  if (state.ok) return <Notice tone="success">{state.message}</Notice>;
  if (!canAccept) {
    return (
      <form action={action} className="flex flex-col gap-2">
        <input type="hidden" name="inquiryId" value={inquiryId} />
        {state.error && <Notice tone="error">{state.error}</Notice>}
        <p className="text-[13px] text-muted">This listing has ended, so you can&apos;t say yes. Decline so {buyerName} isn&apos;t left waiting.</p>
        <SubmitButton name="decision" value="decline" variant="secondary" pendingLabel="Declining…" className="self-start">Decline</SubmitButton>
      </form>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {mode === "accept" ? (
        <form action={action} className="flex flex-col gap-4 rounded-[var(--radius-control)] bg-raised p-4">
          <input type="hidden" name="inquiryId" value={inquiryId} />
          <input type="hidden" name="decision" value="accept" />
          {theirOfferId && <input type="hidden" name="shownOfferId" value={theirOfferId} />}
          {theirOfferPaise !== null && (
            <p className="text-[13px]">
              Accepting also agrees to their offer of <span className="num font-semibold">{formatPaise(theirOfferPaise)}</span> a ticket. Want a different price? Cancel and counter it first.
            </p>
          )}
          {hasWhatsapp ? (
            <Checkbox id={`wa-${inquiryId}`} name="shareWhatsapp" defaultChecked label="Share my WhatsApp" hint="Only this buyer sees it." />
          ) : (
            <p className="text-[13px] text-muted"><Link href="/account" className="font-medium text-accent-strong underline">Add a WhatsApp number</Link> to share it in one tap next time.</p>
          )}
          <Field label="Or a note with how to reach you" htmlFor={`note-${inquiryId}`} optional error={state.fieldErrors?.note}>
            <Textarea id={`note-${inquiryId}`} name="note" rows={2} maxLength={200} placeholder="e.g. Insta @handle, or meet at the library steps 6pm" />
          </Field>
          <div className="flex gap-2">
            <SubmitButton pendingLabel="Sharing…">{theirOfferPaise !== null ? `Accept at ${formatPaise(theirOfferPaise)}` : "Share & accept"}</SubmitButton>
            <button type="button" className={buttonClass("ghost")} onClick={() => setMode("idle")}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-2">
          {hasWhatsapp ? (
            // One tap: say yes (to their offer or the agreed price, when there is one) and share the
            // number. The button says exactly that before the tap; the server does both together.
            <form action={action} className="flex flex-col gap-2">
              <input type="hidden" name="inquiryId" value={inquiryId} />
              <input type="hidden" name="decision" value="accept" />
          {theirOfferId && <input type="hidden" name="shownOfferId" value={theirOfferId} />}
              <input type="hidden" name="shareWhatsapp" value="on" />
              <SubmitButton variant="buy" size="lg" pendingLabel="Sharing…" className="w-full">
                {theirOfferPaise !== null
                  ? `Take ${formatPaise(theirOfferPaise)} & share WhatsApp`
                  : agreedPricePaise !== null
                    ? `Share WhatsApp · confirm ${formatPaise(agreedPricePaise)}`
                    : "Say yes & share WhatsApp"}
              </SubmitButton>
              <p className="text-[12px] text-muted">Only {buyerName} sees your number, nobody else.</p>
            </form>
          ) : null}
          <form action={action} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="inquiryId" value={inquiryId} />
            <button type="button" className={buttonClass(hasWhatsapp ? "ghost" : "primary", hasWhatsapp ? "sm" : "md")} onClick={() => setMode("accept")}>
              {hasWhatsapp ? "Reply with a note instead" : "Accept & share contact"}
            </button>
            <SubmitButton name="decision" value="decline" variant={hasWhatsapp ? "ghost" : "secondary"} size={hasWhatsapp ? "sm" : "md"} pendingLabel="Declining…">Decline</SubmitButton>
          </form>
        </div>
      )}
    </div>
  );
}

export function SmallAction({ inquiryId, kind }: { inquiryId: string; kind: "withdraw" | "close" }) {
  const [state, action] = useActionState(kind === "withdraw" ? withdraw : close, initialState);
  if (state.ok) return <span className="text-sm text-muted">{state.message}</span>;
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <SubmitButton variant="ghost" size="sm" pendingLabel="…">{kind === "withdraw" ? "Withdraw request" : "Close conversation"}</SubmitButton>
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
  const [state, action] = useActionState(confirm, initialState);
  const [asking, setAsking] = useState<(typeof OUTCOMES)[number] | null>(null);
  if (state.ok) return <Notice tone="success">{state.message}</Notice>;
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="inquiryId" value={inquiryId} />
      <p className="text-sm font-medium">How did it go?</p>
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {asking ? (
        <div className="flex flex-col gap-2 rounded-[10px] bg-raised p-3">
          <p className="text-sm">Record this as &ldquo;{asking[1]}&rdquo;? You can&apos;t change it afterwards.</p>
          <div className="flex flex-wrap gap-2">
            <SubmitButton name="outcome" value={asking[0]} variant={asking[0] === "disputed" ? "danger" : "secondary"} size="sm" pendingLabel="Saving…">
              Yes, record it
            </SubmitButton>
            <button type="button" onClick={() => setAsking(null)} className={buttonClass("ghost", "sm")}>Go back</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {OUTCOMES.map((o) =>
            o[0] === "completed" ? (
              <SubmitButton key={o[0]} name="outcome" value={o[0]} variant="secondary" size="sm" pendingLabel="Saving…">
                {o[1]}
              </SubmitButton>
            ) : (
              <button key={o[0]} type="button" onClick={() => setAsking(o)} className={buttonClass("secondary", "sm")}>
                {o[1]}
              </button>
            ),
          )}
        </div>
      )}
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

const OFFER_NOTE: Record<OfferView["status"], string> = {
  open: "waiting",
  accepted: "deal",
  declined: "passed",
  superseded: "countered",
  withdrawn: "withdrawn",
};

/**
 * The bargaining strip: each offer is a little price tab, newest last. Whoever didn't make the
 * open offer can take it, pass, or counter; whoever made it can pull it back. Until someone
 * actually wants to bargain it stays a single line ("Don't like the price?"), so the plain
 * path stays plain.
 */
export function Bargain({
  inquiryId, offers, otherName, agreedPricePaise, canOffer, askingPricePaise, role, oneTapTake = false,
}: {
  inquiryId: string;
  offers: OfferView[];
  otherName: string;
  agreedPricePaise: number | null;
  /** False when the conversation is closed or the buyer can't open bargaining on a fixed price. */
  canOffer: boolean;
  askingPricePaise: number;
  role: "buyer" | "seller";
  /** The seller's reply form below already offers "Take ₹X & share WhatsApp", so don't repeat Take here. */
  oneTapTake?: boolean;
}) {
  const [answerState, answerAction] = useActionState(answerOffer, initialState);
  const [offerState, offerAction] = useActionState(offer, initialState);
  const [writing, setWriting] = useState(false);
  const [amountText, setAmountText] = useState(offerState.values?.amount ?? "");
  const open = offers.find((o) => o.status === "open");
  const theirs = open && !open.mine;
  // Shortcuts: meet halfway between their offer and where you stand, or a little under the listed price.
  const myLast = [...offers].reverse().find((o) => o.mine);
  const standing = myLast?.amountPaise ?? (role === "seller" ? askingPricePaise : null);
  const amountChips: AmountChip[] = [];
  if (open && !open.mine && standing !== null) {
    const half = roundRupees((open.amountPaise + standing) / 2);
    if (half !== open.amountPaise && half !== standing && half <= askingPricePaise) amountChips.push({ label: "Meet halfway", paise: half });
  } else if (!theirs) {
    amountChips.push(...percentOff(askingPricePaise, [5, 10, 15]));
  }
  const fe = offerState.fieldErrors ?? {};
  const fieldId = `amount-${inquiryId}`;
  const showForm = writing || Boolean(fe.amount || offerState.error);

  if (offers.length === 0 && !canOffer && agreedPricePaise === null) return null;
  // Nobody has bargained yet: just the invitation.
  if (offers.length === 0 && agreedPricePaise === null && !showForm) {
    return (
      <button type="button" onClick={() => setWriting(true)} className="tap self-start text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline">
        {role === "buyer" ? "Don't like the price? Make an offer" : "Want a different price? Suggest one"}
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-control)] bg-raised p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">{agreedPricePaise !== null ? "Price agreed" : "Bargaining"}</p>
        <p className="text-[12px] text-muted">price {formatPaise(askingPricePaise)} · per ticket</p>
      </div>

      {offers.length > 0 && (
        <ol className="flex flex-wrap items-center gap-2" aria-label="Offers so far">
          {offers.map((o) => {
            // Retired offers stay full-contrast text; the neutral chip (and the strike) mark them.
            const retired = o.status === "superseded" || o.status === "withdrawn" || o.status === "declined";
            return (
              <li key={o.id} className="flex items-center gap-[2px] text-[13px]">
                <span className={`rounded-l-[var(--radius-control)] px-2 py-1 ${o.mine && !retired ? "bg-accent-field text-accent-ink" : "bg-surface text-ink"}`}>
                  {o.mine ? "you" : otherName}
                </span>
                <span className={`num rounded-r-full py-1 pr-3 pl-2 font-semibold ${o.status === "accepted" ? "bg-positive-soft text-positive-ink ring-1 ring-positive-line ring-inset" : o.mine && !retired ? "bg-accent-track text-accent-ink" : "bg-control/50 text-ink"} ${o.status === "superseded" || o.status === "withdrawn" ? "line-through" : ""}`}>
                  {formatPaise(o.amountPaise)}
                </span>
                <span className="sr-only">, {OFFER_NOTE[o.status]}</span>
              </li>
            );
          })}
        </ol>
      )}

      {agreedPricePaise !== null ? (
        <p className="pop relative rounded-[var(--radius-control)] bg-positive-soft px-3 py-2 text-[15px] text-positive-ink">
          <Confetti />
          <span className="font-semibold">Deal.</span> Agreed at <span className="num font-semibold">{formatPaise(agreedPricePaise)}</span> a ticket. Pay at the handover, after you&apos;ve checked it.
        </p>
      ) : (
        <>
          {answerState.error && <Notice tone="error">{answerState.error}</Notice>}
          {offerState.error && <Notice tone="error">{offerState.error}</Notice>}
          {offerState.ok && <Notice tone="success">{offerState.message}</Notice>}
          {open && (
            <form action={answerAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="offerId" value={open.id} />
              {theirs ? (
                <>
                  {oneTapTake ? (
                    <span className="text-[13px] text-muted">Take it with the green button below, or</span>
                  ) : (
                    <SubmitButton name="decision" value="accept" variant="dark" size="sm" pendingLabel="Locking it in…">
                      Take {formatPaise(open.amountPaise)}
                    </SubmitButton>
                  )}
                  <SubmitButton name="decision" value="decline" variant="secondary" size="sm" pendingLabel="…">
                    Pass
                  </SubmitButton>
                </>
              ) : (
                <>
                  <span className="text-[13px] text-muted">waiting on {otherName} to reply</span>
                  <SubmitButton name="decision" value="withdraw" variant="ghost" size="sm" pendingLabel="…">
                    Withdraw offer
                  </SubmitButton>
                </>
              )}
            </form>
          )}
          {canOffer && !(open && open.mine) && !showForm && (
            <button type="button" onClick={() => setWriting(true)} className="tap self-start text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline">
              {theirs ? "Counter offer" : role === "buyer" ? "Make another offer" : "Suggest a price"}
            </button>
          )}
          {canOffer && !(open && open.mine) && showForm && (
            <form action={offerAction} className="flex flex-wrap items-end gap-2" noValidate>
              <input type="hidden" name="inquiryId" value={inquiryId} />
              {amountChips.length > 0 && <div className="w-full"><AmountChips grid={amountChips.length > 1} chips={amountChips} value={amountText} onPick={setAmountText} label="Quick amounts" /></div>}
              <div className="flex flex-col gap-1">
                <label htmlFor={fieldId} className="text-[13px] font-medium">{theirs ? "Or counter with" : "Your offer"} (₹)</label>
                <Input
                  id={fieldId}
                  name="amount"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => setAmountText(cleanRupeesTyping(e.target.value))}
                  autoComplete="off"
                  className="num w-32 font-semibold"
                  {...describedBy(fieldId, fe.amount)}
                />
              </div>
              <SubmitButton variant="secondary" pendingLabel="Sending…">{theirs ? "Counter" : "Send offer"}</SubmitButton>
              <button type="button" onClick={() => setWriting(false)} className={buttonClass("ghost", "md")}>Cancel</button>
              {fe.amount && <p id={`${fieldId}-error`} className="w-full text-[13px] font-medium text-negative">{fe.amount}</p>}
            </form>
          )}
        </>
      )}
    </div>
  );
}

/** One tap into WhatsApp with the other person, the first message already written (and signed by ResTix). */
export function WhatsAppSeller({ href, preview, name }: { href: string; preview: string; name: string }) {
  return (
    <div className="flex flex-col gap-2">
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={buttonClass("buy", "md", "self-start")}>
        <MessageCircle className="size-4" aria-hidden /> WhatsApp {name}
      </a>
      <p className="text-[13px] text-muted">
        Opens WhatsApp with this ready to send (you can edit it): <span className="whitespace-pre-line text-ink-soft">&ldquo;{preview}&rdquo;</span>
      </p>
    </div>
  );
}
