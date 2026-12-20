"use client";

import { celebrate } from "@/components/moment";
import { useRef, useState } from "react";
import { NumberRoll } from "@/components/ui/number-roll";
import { useFormAction } from "@/lib/use-form-action";
import { REPORT_REASONS, type ReportReason } from "@/lib/report-reasons";
import { sellerActionsFor, type ListingStatus, type SellerAction } from "@/lib/listing-rules";
import { contactSeller, listingAction, reportListing } from "../actions";
import { Field, Select, Textarea, Input, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { PhoneInput } from "@/components/ui/phone-input";
import { SubmitButton } from "@/components/ui/submit-button";
import { HoldButton } from "@/components/ui/hold-button";
import { buttonClass } from "@/components/ui/button";
import { cleanRupeesTyping, formatPaise, parseRupees } from "@/lib/money";
import { unitPrice } from "@/lib/listing-rules";
import { ChevronDown, Lock, MessageCircle, Minus, Plus, Tag } from "lucide-react";
import { AmountChips, percentOff } from "@/components/ui/amount-chips";

const DEFAULT_NOTE = "Hey! Is this still available? I could meet whenever works for you.";

const askWithTick: typeof contactSeller = async (prev, formData) => {
  const result = await contactSeller(prev, formData);
  if (result.ok) celebrate({ title: "Asked.", text: "If they say yes, you'll see how to reach them in Inquiries. Don't pay before you've seen the ticket." });
  return result;
};

export function ContactForm({
  listingId, maxQuantity, sellerName, negotiable, askingPricePaise, bulkMinQuantity, bulkPricePaise, savedWhatsapp,
}: {
  listingId: string;
  maxQuantity: number;
  sellerName: string;
  negotiable: boolean;
  askingPricePaise: number;
  bulkMinQuantity: number | null;
  bulkPricePaise: number | null;
  /** The buyer's saved WhatsApp number, if any (shown masked). */
  savedWhatsapp: string | null;
}) {
  const { state, form, rev } = useFormAction(askWithTick);
  const fe = state.fieldErrors ?? {};
  const [share, setShare] = useState(state.values ? state.values.shareWhatsapp === "on" : true);
  const [qty, setQty] = useState(() => Math.min(maxQuantity, Math.max(1, Number(state.values?.quantity ?? 1) || 1)));
  const [offerText, setOfferText] = useState(state.values?.offer ?? "");
  const noteTouched = useRef(false);
  // Shown closed too: it is sent in the buyer's name, so they should see it before they tap.
  const [note, setNote] = useState(state.values?.message ?? DEFAULT_NOTE);
  const each = unitPrice({ askingPricePaise, bulkMinQuantity, bulkPricePaise }, qty);
  const dealOn = each < askingPricePaise;
  const offerPaise = parseRupees(offerText);
  const toDeal = bulkMinQuantity !== null && bulkPricePaise !== null && qty < bulkMinQuantity && bulkMinQuantity <= maxQuantity ? bulkMinQuantity - qty : 0;
  return (
    <div data-sent={state.ok ? "true" : undefined}>
      {state.ok ? (
        <Notice tone="success" title="Request sent">{state.message}</Notice>
      ) : (
        <form {...form} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="quantity" value={qty} />
          {state.error && <Notice tone="error">{state.error}</Notice>}

          {/* The quick path: how many, what it comes to, one button. */}
          <div className="flex items-center justify-between gap-4 rounded-[10px] bg-raised px-4 py-3">
            {maxQuantity > 1 ? (
              <div className="flex items-center gap-1" role="group" aria-label="How many tickets">
                <QtyButton label="One fewer" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="size-4" /></QtyButton>
                <span className="num w-10 text-center text-lg font-semibold" aria-live="polite">{qty}</span>
                <QtyButton label="One more" disabled={qty >= maxQuantity} onClick={() => setQty((q) => Math.min(maxQuantity, q + 1))}><Plus className="size-4" /></QtyButton>
              </div>
            ) : (
              <span className="text-sm text-muted">1 ticket</span>
            )}
            <div className="text-right">
              <p className={`num text-xl leading-none font-bold ${dealOn ? "text-price-low" : ""}`}><NumberRoll text={formatPaise(each * qty)} /></p>
              <p className="mt-1 text-[12px] text-muted">{qty > 1 ? `${formatPaise(each)} each${dealOn ? ", deal price" : ""}` : "total"}</p>
            </div>
          </div>
          {toDeal > 0 && (
            <p className="-mt-2 text-[13px] font-medium text-price-low">
              Add {toDeal} more to get {formatPaise(bulkPricePaise!)} each.
            </p>
          )}

          {/* Private until accepted: the core promise, said where the decision is made. */}
          <div className={`overflow-hidden rounded-[12px] border transition-colors duration-200 ${share ? "border-positive-line bg-positive-soft/40" : "border-border bg-surface"}`}>
            <label className="flex cursor-pointer items-center gap-3 p-3.5">
              <span aria-hidden className={`grid size-10 flex-none place-items-center rounded-full transition-colors duration-200 ${share ? "bg-buy text-white" : "bg-raised text-muted"}`}>
                <MessageCircle className="size-5" strokeWidth={2} />
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block text-[15px] font-semibold">Let {sellerName.split(/\s+/)[0]} WhatsApp me if they say yes</span>
                <span className="mt-0.5 flex items-center gap-1 text-[13px] text-muted">
                  <Lock className="size-3.5 flex-none" aria-hidden />
                  {savedWhatsapp ? `Your number (•••• ${savedWhatsapp.slice(-4)}) stays hidden till then` : "Number stays hidden till then"}
                </span>
              </span>
              <input
                key={`wa-${rev}`}
                type="checkbox"
                role="switch"
                name="shareWhatsapp"
                checked={share}
                onChange={(e) => setShare(e.target.checked)}
                className="switch"
              />
            </label>
            {share && !savedWhatsapp && (
              <div className="wheel-in flex flex-col gap-1.5 border-t border-positive-line/70 px-3.5 pt-3 pb-3.5">
                <PhoneInput name="whatsapp" aria-label="Your WhatsApp number" defaultValue={state.values?.whatsapp ?? ""} aria-invalid={fe.whatsapp ? true : undefined} />
                {fe.whatsapp ? (
                  <p className="text-[13px] font-medium text-negative" role="alert">{fe.whatsapp}</p>
                ) : (
                  <p className="text-[12px] text-muted">Saved to your account for next time. Abroad? Type +country first.</p>
                )}
              </div>
            )}
          </div>

          {negotiable && (
            <details className="group" open={Boolean(fe.offer || state.values?.offer) || undefined}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-[12px] border border-dashed border-control px-3.5 py-2.5 text-[15px] font-medium transition-colors hover:border-accent group-open:rounded-b-none group-open:border-solid group-open:border-border [&::-webkit-details-marker]:hidden">
                <Tag className="size-4 flex-none text-accent-strong" aria-hidden />
                <span className="flex-1">Don&apos;t like the price? Make an offer</span>
                <ChevronDown className="size-4 flex-none text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
              </summary>
              <div className="flex flex-col gap-3 rounded-b-[12px] border border-t-0 border-border px-3.5 pt-3 pb-4">
                <Field
                  label="Your offer per ticket"
                  htmlFor="offer"
                  optional
                  error={fe.offer}
                  hint={offerPaise !== null && offerPaise > each ? <span className="font-medium text-negative">{offerHint(offerPaise, each)}</span> : offerHint(offerPaise, each)}
                >
                  <div className="relative">
                    <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[20px] font-semibold text-muted">₹</span>
                    <Input id="offer" name="offer" inputMode="decimal" autoComplete="off" value={offerText} onChange={(e) => setOfferText(cleanRupeesTyping(e.target.value))} className="num h-12! rounded-[10px] pl-9 text-[20px] font-semibold" {...describedBy("offer", fe.offer, true)} />
                  </div>
                  <AmountChips grid chips={percentOff(each, [5, 10, 15])} value={offerText} onPick={setOfferText} label="Quick offers" />
                </Field>
              </div>
            </details>
          )}

          <details className="group rounded-[10px] border border-border" open={Boolean(fe.message) || undefined}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="block">Your message</span>
                <span className="block truncate text-[13px] font-normal text-muted group-open:hidden">{note}</span>
              </span>
              <ChevronDown className="size-4 flex-none text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
            </summary>
            <div className="flex flex-col gap-4 border-t border-border px-3 pt-3 pb-4">
              <Field label={`Message to ${sellerName}`} htmlFor="message" error={fe.message} hint="Say when you could meet. Don't send money before you have the ticket.">
                <Textarea
                  id="message"
                  name="message"
                  // The suggested note is there so one tap can send; the first tap selects it, so typing replaces it.
                  onFocus={(e) => { if (!noteTouched.current) { noteTouched.current = true; e.currentTarget.select(); } }}
                  rows={3}
                  maxLength={1000}
                  required
                  defaultValue={state.values?.message ?? DEFAULT_NOTE}
                  onInput={(e) => setNote(e.currentTarget.value)}
                  {...describedBy("message", fe.message, true)}
                />
              </Field>
            </div>
          </details>

          <SubmitButton travel size="lg" variant="buy" pendingLabel="Sending…">
            Request {qty === 1 ? "this ticket" : `${qty} tickets`}
          </SubmitButton>
          <p className="-mt-1 text-center text-[12px] text-muted">Free. The seller sees your name, never your email or number.</p>
        </form>
      )}
    </div>
  );
}

/** Said back as the buyer types: how far under the price the offer is, or why it won't work. */
function offerHint(offerPaise: number | null, each: number): string {
  if (offerPaise === null || offerPaise <= 0) return `The seller can take it, counter or pass. It can't go above ${formatPaise(each)}.`;
  if (offerPaise > each) return `That's above the price (${formatPaise(each)}). Offers can only go lower.`;
  if (offerPaise === each) return "That's the asking price. You can just request it.";
  const off = Math.round(((each - offerPaise) / each) * 100);
  return `${formatPaise(each - offerPaise)} under the price${off > 0 ? ` (${off}% off)` : ""}. The seller can take it, counter or pass.`;
}

function QtyButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 touch-manipulation place-items-center rounded-full border border-control bg-surface transition-transform duration-150 hover:border-control-hover active:scale-90 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

const ACTION_LABEL: Partial<Record<SellerAction, string>> = {
  publish: "Publish",
  resume: "Resume",
  pause: "Pause",
  mark_sold: "Mark sold",
  mark_unavailable: "Take down",
  withdraw: "Back to draft",
  delete: "Delete",
};

const UNDOABLE_NO = new Set<SellerAction>(["mark_sold", "mark_unavailable"]);

export function OwnerActions({ listingId, version, status }: { listingId: string; version: number; status: ListingStatus }) {
  const { state, form } = useFormAction(listingAction);
  const actions = sellerActionsFor(status).filter((a) => a !== "edit");
  if (actions.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.ok && state.message && <Notice tone="success">{state.message}</Notice>}
      <form {...form} className="flex flex-wrap gap-2">
        <input type="hidden" name="listingId" value={listingId} />
        <input type="hidden" name="version" value={version} />
        {actions
          .filter((a) => a !== "delete")
          .map((a) => {
            const primary = a === (actions.includes("resume") ? "resume" : actions.includes("publish") ? "publish" : "mark_sold");
            // Marking sold or taking down can't be undone, so those are held, not tapped.
            if (UNDOABLE_NO.has(a)) return <HoldButton key={a} name="action" value={a} variant={primary ? "primary" : "secondary"}>{ACTION_LABEL[a]!}</HoldButton>;
            return (
              <SubmitButton key={a} name="action" value={a} variant={primary ? "primary" : "secondary"} pendingLabel="Saving…">
                {ACTION_LABEL[a]}
              </SubmitButton>
            );
          })}
        {actions.includes("delete") && <HoldButton name="action" value="delete" variant="ghost" className="text-negative" pendingLabel="Deleting…">Delete</HoldButton>}
      </form>
      {actions.some((a) => UNDOABLE_NO.has(a) || a === "delete") && <p className="text-[13px] text-muted">{actions.filter((a) => UNDOABLE_NO.has(a) || a === "delete").map((a) => ACTION_LABEL[a]).join(", ")}: press and hold. It can&apos;t be undone.</p>}
    </div>
  );
}

export function ReportForm({ listingId }: { listingId: string }) {
  const { state, form } = useFormAction(reportListing);
  const [open, setOpen] = useState(false);
  const fe = state.fieldErrors ?? {};
  if (state.ok) return <Notice tone="success">{state.message}</Notice>;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="tap text-sm text-muted underline hover:text-ink">
        Something off? Report this listing
      </button>
    );
  }
  return (
    <form {...form} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="listingId" value={listingId} />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <Field label="What's wrong?" htmlFor="reason" error={fe.reason}>
        <Select id="reason" name="reason" defaultValue={(state.values?.reason as ReportReason) ?? ""} required {...describedBy("reason", fe.reason)}>
          <option value="" disabled>Choose a reason</option>
          {Object.entries(REPORT_REASONS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      <Field label="Details" htmlFor="details" optional hint="What happened? Moderators see this; the seller doesn't see who reported." error={fe.details}>
        <Textarea id="details" name="details" rows={3} maxLength={2000} defaultValue={state.values?.details ?? ""} {...describedBy("details", fe.details, true)} />
      </Field>
      <div className="flex gap-2">
        <SubmitButton variant="dark" pendingLabel="Sending…">Send report</SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>Cancel</button>
      </div>
    </form>
  );
}
