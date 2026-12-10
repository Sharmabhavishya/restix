"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Minus, Plus, Users } from "lucide-react";
import { FORMAT_ICON } from "@/components/format-icon";
import { EventPicker } from "@/components/event-picker";
import { initialState, type ActionState } from "@/lib/action-state";
import { useFormFeedback } from "@/lib/use-form-feedback";
import { saveSellDraft, useSellDraft } from "@/lib/use-sell-draft";
import {
  FORMAT_HINT, FORMAT_LABEL, FORMATS, HANDOVER_LABEL, handoversFor, defaultHandover,
  type HandoverMethod, type TicketFormat, type TransferPolicy,
} from "@/lib/listing-rules";
import { dealFor, TIER_LABEL } from "@/lib/deal";
import { cleanRupeesTyping, formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { formatDateTime, fromLocalInput, toLocalInput } from "@/lib/format";
import { DateTimeQuick, type DateChip } from "@/components/event-fields";
import { addDays, joinLocal } from "@/lib/quick-dates";
import type { PriceTier } from "@/lib/deal";
import { marketHintAction, saveListing } from "./actions";
import type { MarketHint } from "@/server/listings";
import { Field, Input, Select, Textarea, Checkbox, describedBy } from "@/components/ui/field";
import { Notice } from "@/components/ui/bits";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { PRICE_TONE, TicketCard } from "@/components/ticket-card";
import { AmountChips, roundRupees, type AmountChip } from "@/components/ui/amount-chips";



export interface FormEvent {
  id: string;
  name: string;
  startsAt: string;
  closesAt: string;
  status: string;
  transferPolicy: TransferPolicy;
  policySource: string | null;
  isFixture: boolean;
  ticketTypes: { id: string; name: string; faceValuePaise: number | null }[];
  /** The kind of ticket the whole event uses, when the event says. The seller can still change it. */
  ticketFormat: TicketFormat | null;
  /** Students looking for tickets to it. */
  wants?: number;
}

export interface ListingDefaults {
  listingId?: string;
  version?: number;
  eventId?: string;
  ticketTypeId?: string;
  format?: TicketFormat;
  quantity?: number;
  askingPricePaise?: number;
  originalPricePaise?: number | null;
  priceNegotiable?: boolean;
  bulkMinQuantity?: number | null;
  bulkPricePaise?: number | null;
  handoverMethod?: HandoverMethod;
  meetupArea?: string | null;
  handoverNotes?: string | null;
  sellerNotes?: string | null;
  expiresAt?: string | null;
}

/**
 * Listing in three answers: which event, what kind of ticket, how many for how much. Everything
 * else (offers, multi-ticket deals, handover details, notes) sits in "more options" sections that
 * stay shut unless you open them or something in them needs fixing.
 */
export function ListingForm({ events, defaults = {}, editing = false }: { events: FormEvent[]; defaults?: ListingDefaults; editing?: boolean }) {
  const [state, action] = useActionState(saveListing, initialState);
  const { ref: formRef, rev } = useFormFeedback(state);
  const v = state.values;
  // Fields changed since the last result lose their error at once (text, red border, aria-invalid).
  // Keyed to `state`, so the next result starts with a clean slate. `rawFe` keeps sections that
  // an error opened from snapping shut mid-edit.
  const [edited, setEdited] = useState<{ result: ActionState; names: ReadonlySet<string> }>({ result: state, names: NO_NAMES });
  const editedNow = edited.result === state ? edited.names : NO_NAMES;
  const rawFe = state.fieldErrors ?? {};
  const fe = Object.fromEntries(Object.entries(rawFe).filter(([k]) => !editedNow.has(k)));
  const rawFeKeys = Object.keys(rawFe);
  // A notice about field errors hides once every one of them is fixed; any other error stays.
  const showError = Boolean(state.error) && (rawFeKeys.length === 0 || rawFeKeys.some((k) => !editedNow.has(k)));
  function touch(...names: string[]) {
    if (rawFeKeys.length === 0 || names.every((n) => !(n in rawFe) || editedNow.has(n))) return;
    setEdited((cur) => ({ result: state, names: new Set([...(cur.result === state ? cur.names : []), ...names]) }));
  }
  const [eventId, setEventId] = useState(v?.eventId ?? defaults.eventId ?? "");
  const event = useMemo(() => events.find((e) => e.id === eventId), [events, eventId]);
  const [ticketTypeId, setTicketTypeId] = useState(v?.ticketTypeId ?? defaults.ticketTypeId ?? event?.ticketTypes[0]?.id ?? "");
  const ticketType = event?.ticketTypes.find((t) => t.id === ticketTypeId);
  const [format, setFormat] = useState<TicketFormat>(((v?.format === "digital" ? "qr" : v?.format) as TicketFormat) ?? defaults.format ?? event?.ticketFormat ?? "wristband");
  // When the event says what kind of ticket it has, that's shown as settled; "change it" opens every option.
  const [changingFormat, setChangingFormat] = useState(false);
  const [quantity, setQuantity] = useState(() => clampQty(Number(v?.quantity ?? defaults.quantity ?? 1)));
  const [price, setPrice] = useState(v?.askingPrice ?? paiseToInput(defaults.askingPricePaise));
  // Bargaining is on unless the seller turns it off (an existing listing keeps its own setting).
  const [negotiable, setNegotiable] = useState(v ? v.priceNegotiable === "on" : defaults.priceNegotiable ?? true);
  const [bulkMin, setBulkMin] = useState(v?.bulkMinQuantity ?? (defaults.bulkMinQuantity ? String(defaults.bulkMinQuantity) : ""));
  const [bulkPrice, setBulkPrice] = useState(v?.bulkPrice ?? paiseToInput(defaults.bulkPricePaise ?? null));
  const [meetup, setMeetup] = useState(v?.meetupArea ?? defaults.meetupArea ?? "");
  const [expiresAt, setExpiresAt] = useState(v?.expiresAt ?? defaults.expiresAt ?? "");

  // What others are asking for this ticket type, once there are at least two to compare with.
  const [market, setMarket] = useState<{ key: string; hint: MarketHint | null } | null>(null);
  useEffect(() => {
    if (!eventId || !ticketTypeId) return;
    let stale = false;
    const key = `${eventId}:${ticketTypeId}`;
    const t = window.setTimeout(async () => {
      const hint = await marketHintAction(eventId, ticketTypeId).catch(() => null);
      if (!stale) setMarket({ key, hint });
    }, 300);
    return () => { stale = true; window.clearTimeout(t); };
  }, [eventId, ticketTypeId]);
  const marketNow = market?.key === `${eventId}:${ticketTypeId}` ? market.hint : null;

  // A new listing keeps its quick answers on this device, and offers them back after a closed tab.
  const savedDraft = useSellDraft();
  const [draftHandled, setDraftHandled] = useState(false);
  const draftsOn = !editing && !defaults.listingId && !defaults.eventId;
  // Offered only while the form is still untouched; once someone starts a new one, that replaces the old draft.
  const offerDraft = draftsOn && !draftHandled && !eventId && !price && savedDraft !== null && events.some((e) => e.id === savedDraft.eventId);
  useEffect(() => {
    if (!draftsOn || offerDraft || (!eventId && !price)) return;
    saveSellDraft({ eventId, ticketTypeId, format, quantity, price, meetup, negotiable });
  }, [draftsOn, offerDraft, eventId, ticketTypeId, format, quantity, price, meetup, negotiable, state]);
  function restoreDraft() {
    if (!savedDraft) return;
    const ev = events.find((e) => e.id === savedDraft.eventId);
    if (!ev) return;
    setEventId(ev.id);
    touch("eventId", "ticketTypeId", "format", "quantity", "askingPrice", "meetupArea", "priceNegotiable");
    setTicketTypeId(ev.ticketTypes.some((t) => t.id === savedDraft.ticketTypeId) ? savedDraft.ticketTypeId : ev.ticketTypes[0]?.id ?? "");
    if (FORMATS.includes(savedDraft.format as TicketFormat)) setFormat(savedDraft.format as TicketFormat);
    setQuantity(clampQty(savedDraft.quantity));
    setPrice(savedDraft.price);
    setMeetup(savedDraft.meetup);
    setNegotiable(savedDraft.negotiable);
    setDraftHandled(true);
  }

  const pricePaise = parseRupees(price);
  const bulkPricePaise = parseRupees(bulkPrice);
  // A deal threshold above the quantity (after lowering it) no longer applies.
  const bulkMinN = Number(bulkMin) <= quantity ? Number(bulkMin) : 0;
  const handovers = handoversFor(format);
  const faceValue = ticketType?.faceValuePaise ?? null;
  const capped = event?.transferPolicy === "face_value_only";
  const deal = pricePaise !== null ? dealFor({ askingPricePaise: pricePaise, faceValuePaise: faceValue }) : null;
  const blocked = event?.status === "cancelled" || event?.transferPolicy === "prohibited";
  const needsPaid = capped && faceValue === null;

  const formatSettled = Boolean(event?.ticketFormat) && format === event?.ticketFormat && !changingFormat && !rawFe.format;
  const opened = (keys: string[], hasDefault = false) => keys.some((k) => rawFe[k]) || hasDefault || undefined;
  const done = [Boolean(event && ticketTypeId), Boolean(event), pricePaise !== null && pricePaise > 0];
  const doneCount = done.filter(Boolean).length;
  const priceChips = quickPrices(faceValue, marketNow?.medianPaise ?? null);
  const expiryPicked = fromLocalInput(expiresAt);
  // The preview's stand-in date before an event is picked: a week out, fixed for this form.
  const [placeholderDate] = useState(() => new Date(Date.now() + 7 * 86_400_000));

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={() => saveSellDraft(null)}
      onChange={(e) => {
        const t: EventTarget = e.target;
        if ((t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement) && t.name) touch(t.name);
      }}
      className="flex flex-col gap-8"
      noValidate
    >
      {offerDraft && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-border bg-raised px-4 py-3 text-sm">
          <span>You started a listing here before. Pick up where you left off?</span>
          <span className="flex gap-2">
            <button type="button" onClick={restoreDraft} className={buttonClass("dark", "sm")}>Continue it</button>
            <button type="button" onClick={() => { saveSellDraft(null); setDraftHandled(true); }} className={buttonClass("ghost", "sm")}>Start fresh</button>
          </span>
        </div>
      )}
      {/* Live preview: the exact card people will see, changing shape with the kind of ticket. */}
      <section aria-label="Preview" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-muted">{event ? "preview · this is how it shows up" : "preview · pick an event to see yours"}</p>
          {!editing && (
            <p className="flex items-center gap-2 text-[12px] font-medium text-muted">
              <span className="sr-only">{doneCount} of 3 steps done</span>
              <span aria-hidden className="flex gap-1">
                {done.map((d, i) => (
                  <span key={i} className={`h-1.5 w-5 rounded-full transition-colors duration-300 ${d ? "bg-accent" : "bg-border"}`} />
                ))}
              </span>
              <span className="num" aria-hidden>{doneCount}/3</span>
            </p>
          )}
        </div>
        <div aria-hidden key={format} className="preview-swap mx-auto w-full max-w-md pt-1">
          <TicketCard
            listing={{
              id: defaults.listingId ?? "preview",
              eventId: event?.id ?? "preview",
              eventName: event?.name ?? "Your event",
              eventStartsAt: event ? new Date(event.startsAt) : placeholderDate,
              eventIsFixture: event?.isFixture,
              ticketTypeName: ticketType?.name ?? "Ticket",
              format,
              quantity,
              askingPricePaise: pricePaise ?? 0,
              faceValuePaise: faceValue,
              priceNegotiable: negotiable,
              bulkMinQuantity: bulkMinN >= 2 && bulkPricePaise !== null ? bulkMinN : null,
              bulkPricePaise: bulkMinN >= 2 ? bulkPricePaise : null,
              meetupArea: meetup || null,
            }}
            pricePending={pricePaise === null}
            roll
          />
        </div>
      </section>
      {defaults.listingId && <input type="hidden" name="listingId" value={defaults.listingId} />}
      {defaults.version !== undefined && <input type="hidden" name="version" value={defaults.version} />}
      {showError && <Notice tone="error" title="Not saved">{state.error}</Notice>}

      {/* 1. Which event */}
      <Step n={1} title="Which event?" done={done[0]}>
        <Field
          label="Event"
          htmlFor="eventId"
          error={fe.eventId}
          hint={editing ? undefined : <Link href="/sell?add=1#add-event" className="tap font-medium text-accent-strong underline-offset-2 hover:underline">Can&apos;t find it? Add your event</Link>}
        >
          {editing ? (
            <>
              <Select id="eventId" disabled value={eventId}>
                {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </Select>
              <input type="hidden" name="eventId" value={eventId} />
            </>
          ) : (
            <EventPicker
              id="eventId"
              events={events}
              value={eventId}
              invalid={Boolean(fe.eventId)}
              describedBy={fe.eventId ? "eventId-error" : undefined}
              onChange={(id) => {
                const next = events.find((x) => x.id === id);
                touch("eventId", "ticketTypeId", "format");
                setEventId(id);
                setTicketTypeId(next?.ticketTypes[0]?.id ?? "");
                if (next?.ticketFormat) setFormat(next.ticketFormat);
                setChangingFormat(false);
              }}
            />
          )}
        </Field>
        {event && (event.wants ?? 0) > 0 && (
          <p className="-mt-2 flex items-center gap-2 rounded-[10px] bg-sticker/30 px-3 py-2 text-[14px] font-medium text-ink">
            <Users className="size-4 flex-none" aria-hidden /> {event.wants} {event.wants === 1 ? "person is" : "people are"} looking for tickets to this.
          </p>
        )}
        {blocked && <Notice tone="error" title="Can't list for this event">Tickets for this event can&apos;t be resold right now.</Notice>}
        {event && event.ticketTypes.length > 1 ? (
          <fieldset key={`level-${rev}`}>
            <legend className="mb-1.5 text-sm font-medium">Which level?</legend>
            <div className="flex flex-wrap gap-2">
              {event.ticketTypes.map((t) => {
                const on = t.id === ticketTypeId;
                return (
                  <label
                    key={t.id}
                    className={`opt-pop flex min-h-11 cursor-pointer flex-col justify-center rounded-[10px] border px-4 py-2 transition-[border-color,background-color,transform] duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent motion-safe:active:scale-[0.97] ${
                      on ? "border-accent bg-accent-soft text-accent-ink" : "border-control bg-surface hover:border-control-hover"
                    }`}
                  >
                    <input type="radio" name="ticketTypeId" value={t.id} checked={on} onChange={() => setTicketTypeId(t.id)} className="sr-only" />
                    <span className="text-[15px] font-semibold">{t.name}</span>
                    {t.faceValuePaise !== null && <span className={`num text-[12px] ${on ? "text-accent-ink/80" : "text-muted"}`}>face value {formatPaise(t.faceValuePaise)}</span>}
                  </label>
                );
              })}
            </div>
            {fe.ticketTypeId && <p className="mt-2 text-[13px] font-medium text-negative">{fe.ticketTypeId}</p>}
          </fieldset>
        ) : (
          <input type="hidden" name="ticketTypeId" value={ticketTypeId} />
        )}
      </Step>

      {/* 2. What kind of ticket */}
      <Step n={2} title="What kind of ticket?" done={done[1]}>
        {formatSettled && event?.ticketFormat ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-accent bg-accent-soft px-4 py-3 text-accent-ink">
            <input type="hidden" name="format" value={format} />
            <span className="flex items-center gap-3">
              {(() => { const Icon = FORMAT_ICON[format]; return <Icon className="size-5 text-accent-strong" strokeWidth={1.75} aria-hidden />; })()}
              <span className="leading-tight">
                <span className="block text-[15px] font-semibold">{FORMAT_LABEL[format]}</span>
                <span className="block text-[12px] text-accent-ink/80">Set by the event, so you don&apos;t need to pick.</span>
              </span>
            </span>
            <button type="button" onClick={() => { touch("format"); setChangingFormat(true); }} className="tap text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline">
              Isn&apos;t this your ticket? Change it
            </button>
          </div>
        ) : (
        <fieldset key={`format-${rev}`}>
          <legend className="sr-only">Kind of ticket</legend>
          {/* Compact tiles (two rows on a phone); the chosen one's description sits underneath. */}
          <div className="grid grid-cols-4 gap-2">
            {FORMATS.map((f) => {
              const Icon = FORMAT_ICON[f];
              const on = format === f;
              return (
                <label
                  key={f}
                  title={FORMAT_HINT[f]}
                  className={`group/fmt opt-pop flex min-h-[4.25rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border px-1 py-2 text-center transition-[border-color,background-color,transform] duration-200 ease-[var(--ease-out-expo)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent motion-safe:active:scale-[0.96] ${
                    on ? "border-accent bg-accent-soft text-accent-ink" : "border-control bg-surface hover:border-control-hover"
                  }`}
                >
                  <input type="radio" name="format" value={f} checked={on} onChange={() => setFormat(f)} className="sr-only" />
                  <Icon className={`size-5 transition-transform duration-300 motion-safe:group-hover/fmt:-rotate-12 ${on ? "text-accent-strong" : "text-muted"}`} strokeWidth={1.75} aria-hidden />
                  <span className="text-[12px] leading-tight font-semibold">{keepHyphenated(FORMAT_LABEL[f])}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-muted" aria-live="polite">
            <span className="font-medium text-ink">{FORMAT_LABEL[format]}</span> · {FORMAT_HINT[format]}
          </p>
          {fe.format && <p className="mt-2 text-[13px] font-medium text-negative">{fe.format}</p>}
          {event?.ticketFormat && format !== event.ticketFormat && (
            <button
              type="button"
              onClick={() => { touch("format"); setFormat(event.ticketFormat!); setChangingFormat(false); }}
              className="tap mt-2 text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline"
            >
              Use the event&apos;s ticket type ({FORMAT_LABEL[event.ticketFormat].toLowerCase()})
            </button>
          )}
        </fieldset>
        )}
      </Step>

      {/* 3. How many, how much */}
      <Step n={3} title="How many, and for how much?" done={done[2]}>
        <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <Field label="Tickets" htmlFor="quantity" error={fe.quantity}>
            <div className="flex h-11 items-center gap-1 sm:h-10">
              <StepButton label="One fewer" disabled={quantity <= 1} onClick={() => { touch("quantity"); setQuantity((q) => clampQty(q - 1)); }}><Minus className="size-4" /></StepButton>
              <input
                id="quantity"
                name="quantity"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={quantity}
                onChange={(e) => setQuantity(clampQty(Number(e.target.value)))}
                className="num h-full w-14 rounded-[var(--radius-control)] border border-control bg-surface text-center text-[17px] font-semibold focus:border-accent focus:ring-3 focus:ring-accent-track focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                {...describedBy("quantity", fe.quantity)}
              />
              <StepButton label="One more" disabled={quantity >= 10} onClick={() => { touch("quantity"); setQuantity((q) => clampQty(q + 1)); }}><Plus className="size-4" /></StepButton>
            </div>
          </Field>
          <Field
            label={quantity > 1 ? "Price per ticket" : "Price"}
            htmlFor="askingPrice"
            error={fe.askingPrice}
            hint={<><PriceHint tier={deal?.tier ?? null} saving={deal?.saving ?? null} face={faceValue} capped={capped} />{marketNow && <span className="mt-1 block">Others are asking {formatPaise(marketNow.minPaise)} to {formatPaise(marketNow.maxPaise)} ({marketNow.count} live, typically {formatPaise(marketNow.medianPaise)}).</span>}</>}
          >
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[17px] font-semibold text-muted">₹</span>
              <Input
                id="askingPrice"
                name="askingPrice"
                inputMode="decimal"
                required
                value={price}
                onChange={(e) => setPrice(cleanRupeesTyping(e.target.value))}
                className="num pl-7 text-[17px] font-semibold"
                autoComplete="off"
                {...describedBy("askingPrice", fe.askingPrice, true)}
              />
            </div>
            <AmountChips chips={priceChips} value={price} onPick={(p) => { touch("askingPrice"); setPrice(p); }} label="Quick prices" />
            {faceValue !== null && faceValue > 0 && (
              <PriceSlider face={faceValue} pricePaise={pricePaise !== null && pricePaise > 0 ? pricePaise : null} tier={deal?.tier ?? null} capped={capped} onPick={(p) => { touch("askingPrice"); setPrice(paiseToInput(p)); }} />
            )}
          </Field>
        </div>
        {needsPaid && (
          <Field label="What you paid per ticket (₹)" htmlFor="originalPrice" error={fe.originalPrice} hint="This event only allows resale at face value, so buyers see what you paid.">
            <Input id="originalPrice" name="originalPrice" inputMode="decimal" onInput={(e) => { e.currentTarget.value = cleanRupeesTyping(e.currentTarget.value); }} defaultValue={v?.originalPrice ?? paiseToInput(defaults.originalPricePaise ?? null)} {...describedBy("originalPrice", fe.originalPrice, true)} />
          </Field>
        )}
      </Step>

      {/* The extras: shut by default, opened by errors or by values already set. */}
      <div className="flex flex-col gap-2">
        <p className="text-[13px] font-medium text-muted">More options <span className="font-normal">· all optional</span></p>

        <More title="Offers and deals" sub={dealSummary(negotiable, bulkMinN, bulkPricePaise)} open={opened(["bulkMinQuantity", "bulkPrice", "originalPrice"], Boolean(defaults.bulkMinQuantity))}>
          <Checkbox key={`neg-${rev}`} id="priceNegotiable" name="priceNegotiable" label="Open to offers" hint="On by default. Buyers can suggest a price; you take it, counter or pass. Untick for a fixed price." checked={negotiable} onChange={(e) => setNegotiable(e.target.checked)} />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium">Multi-ticket deal</legend>
            <p className="text-[13px] text-muted">
              {quantity < 2 ? "List 2 or more tickets to offer a lower price for buying several." : "A lower price per ticket for anyone taking several, like 3+ for ₹700 each."}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="When buying at least" htmlFor="bulkMinQuantity" error={fe.bulkMinQuantity}>
                <Select id="bulkMinQuantity" name="bulkMinQuantity" value={bulkMinN >= 2 ? bulkMin : ""} onChange={(e) => setBulkMin(e.target.value)} disabled={quantity < 2} {...describedBy("bulkMinQuantity", fe.bulkMinQuantity)}>
                  <option value="">No deal</option>
                  {Array.from({ length: Math.max(0, quantity - 1) }, (_, i) => i + 2).map((n) => (
                    <option key={n} value={n}>{n} tickets</option>
                  ))}
                </Select>
              </Field>
              <Field label="Price each (₹)" htmlFor="bulkPrice" error={fe.bulkPrice}>
                <Input id="bulkPrice" name="bulkPrice" inputMode="decimal" value={bulkMinN >= 2 ? bulkPrice : ""} onChange={(e) => setBulkPrice(cleanRupeesTyping(e.target.value))} disabled={bulkMinN < 2} {...describedBy("bulkPrice", fe.bulkPrice)} />
              </Field>
            </div>
          </fieldset>
          {!needsPaid && (
            <Field label="What you paid per ticket (₹)" htmlFor="originalPrice" optional={!capped} error={fe.originalPrice} hint="Shown to buyers so they can compare.">
              <Input id="originalPrice" name="originalPrice" inputMode="decimal" onInput={(e) => { e.currentTarget.value = cleanRupeesTyping(e.currentTarget.value); }} defaultValue={v?.originalPrice ?? paiseToInput(defaults.originalPricePaise ?? faceValue)} key={ticketTypeId} {...describedBy("originalPrice", fe.originalPrice, true)} />
            </Field>
          )}
        </More>

        <More title="Handover" sub={`${HANDOVER_LABEL[defaults.handoverMethod && handovers.includes(defaults.handoverMethod) ? defaults.handoverMethod : defaultHandover(format)]}${meetup ? ` · ${meetup}` : ""}`} open={opened(["handoverMethod", "meetupArea", "handoverNotes"])}>
          {handovers.length > 1 ? (
            <Field label="How" htmlFor="handoverMethod" error={fe.handoverMethod}>
              <Select id="handoverMethod" name="handoverMethod" defaultValue={v?.handoverMethod ?? defaults.handoverMethod ?? handovers[0]} key={format} {...describedBy("handoverMethod", fe.handoverMethod)}>
                {handovers.map((h) => <option key={h} value={h}>{HANDOVER_LABEL[h]}</option>)}
              </Select>
            </Field>
          ) : (
            <p className="text-[13px] text-muted">
              {format === "app" ? "App transfers happen inside the ticketing app." : `${FORMAT_LABEL[format]}s are physical, so they're handed over in person.`}
            </p>
          )}
          <Field label="Meetup spot" htmlFor="meetupArea" optional error={fe.meetupArea} hint="Somewhere public and busy, like a café or the main gate. Never your room.">
            <Input id="meetupArea" name="meetupArea" maxLength={80} value={meetup} onChange={(e) => setMeetup(e.target.value)} {...describedBy("meetupArea", fe.meetupArea, true)} />
          </Field>
          <Field label="Handover notes" htmlFor="handoverNotes" optional error={fe.handoverNotes} hint="When you're free, anything the buyer should know.">
            <Textarea id="handoverNotes" name="handoverNotes" maxLength={500} rows={2} defaultValue={v?.handoverNotes ?? defaults.handoverNotes ?? ""} {...describedBy("handoverNotes", fe.handoverNotes, true)} />
          </Field>
        </More>

        <More title="Notes and timing" sub={expiryPicked ? `Comes down ${formatDateTime(expiryPicked)}` : "Public note, when it comes down"} open={opened(["sellerNotes", "expiresAt"], Boolean(defaults.expiresAt))}>
          <Field label="Anything else" htmlFor="sellerNotes" optional error={fe.sellerNotes} hint="Public. Keep phone numbers and handles out; you share those when you accept a request.">
            <Textarea id="sellerNotes" name="sellerNotes" maxLength={1000} rows={3} defaultValue={v?.sellerNotes ?? defaults.sellerNotes ?? ""} {...describedBy("sellerNotes", fe.sellerNotes, true)} />
          </Field>
          <DateTimeQuick
            id="expiresAt"
            name="expiresAt"
            label="Take the listing down at"
            optional
            value={expiresAt}
            onChange={(next) => { touch("expiresAt"); setExpiresAt(next); }}
            error={fe.expiresAt}
            max={event ? toLocalInput(new Date(event.closesAt)) : undefined}
            chips={expiryChips(event)}
            hint={event ? `Otherwise it comes down when the event ends (${formatDateTime(new Date(event.closesAt))}).` : "Otherwise it comes down when the event ends."}
          />
        </More>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
        <SubmitButton name="intent" value="publish" disabled={blocked} pendingLabel="Saving…" size="lg" className="sm:min-w-48">
          {editing ? "Save changes" : "Publish listing"}
        </SubmitButton>
        {!editing && (
          <SubmitButton name="intent" value="draft" variant="ghost" size="lg" pendingLabel="Saving…">
            Save as draft
          </SubmitButton>
        )}
        <p className="text-[13px] text-muted sm:ml-auto sm:max-w-[30ch] sm:text-right">
          ResTix never takes money. You and the buyer settle up at the handover.
        </p>
      </div>
    </form>
  );
}

const NO_NAMES: ReadonlySet<string> = new Set();

/** Keeps a hyphenated word on one line ("QR e-ticket" never breaks as "QR e- / ticket"). */
function keepHyphenated(label: string): ReactNode {
  return label.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}{word.includes("-") ? <span className="whitespace-nowrap">{word}</span> : word}</span>
  ));
}

function clampQty(n: number): number {
  return Number.isInteger(n) ? Math.min(10, Math.max(1, n)) : 1;
}

/** One-tap prices: face value and a little under it, and what others typically ask. Whole rupees. */
function quickPrices(face: number | null, median: number | null): AmountChip[] {
  const rupees = roundRupees;
  const out: AmountChip[] = [];
  if (face !== null && face > 0) {
    out.push({ label: "Face value", paise: face });
    out.push({ label: "10% under", paise: rupees(face * 0.9) });
    out.push({ label: "20% under", paise: rupees(face * 0.8) });
  }
  if (median !== null && median > 0) out.push({ label: "Typical", paise: rupees(median) });
  const seen = new Set<number>();
  return out.filter((c) => !seen.has(c.paise) && seen.add(c.paise));
}

/** Take-down shortcuts tied to the event: only the ones still ahead, plus "when it ends" (the default). */
function expiryChips(event: FormEvent | undefined): DateChip[] {
  if (!event) return [];
  const now = Date.now();
  const start = new Date(event.startsAt);
  const chips: DateChip[] = [];
  const dayBefore = fromLocalInput(joinLocal(addDays(toLocalInput(start).slice(0, 10), -1), "20:00"));
  if (dayBefore && dayBefore.getTime() > now) chips.push({ label: "Day before, 8 pm", value: toLocalInput(dayBefore) });
  const threeBefore = new Date(start.getTime() - 3 * 3_600_000);
  if (threeBefore.getTime() > now) chips.push({ label: "3 hours before", value: toLocalInput(threeBefore) });
  if (start.getTime() > now) chips.push({ label: "When it starts", value: toLocalInput(start) });
  chips.push({ label: "When it ends", value: "" });
  return chips;
}

// The meter runs from 40% to 150% of face value; tier bands follow src/lib/deal.ts.
const METER_MIN = 0.4;
const METER_MAX = 1.5;
const METER_BANDS: { tier: PriceTier; to: number; className: string }[] = [
  { tier: "steal", to: 0.7, className: "bg-price-low" },
  { tier: "good", to: 0.9, className: "bg-price-low" },
  { tier: "fair", to: 1, className: "bg-chart-base" },
  { tier: "high", to: 1.2, className: "bg-price-high" },
  { tier: "steep", to: METER_MAX, className: "bg-price-steep" },
];

/**
 * Where the price sits against face value, as a slider: drag along it (or use the arrow keys) and
 * the price field follows in ₹10 steps. Pointer events map the finger straight onto the bar, so
 * the thumb is always under it. Capped events stop at face value. The words in PriceHint say the
 * same for screen readers, and the field stays the source of truth (the server checks it).
 */
function PriceSlider({ face, pricePaise, tier, capped, onPick }: { face: number; pricePaise: number | null; tier: PriceTier | null; capped: boolean; onPick: (paise: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const step = 1000; // ₹10
  const minP = Math.max(step, Math.round((face * METER_MIN) / step) * step);
  const maxP = capped ? face : Math.round((face * METER_MAX) / step) * step;
  const value = pricePaise ?? face;
  const span = METER_MAX - METER_MIN;
  const pos = ((Math.min(METER_MAX, Math.max(METER_MIN, value / face)) - METER_MIN) / span) * 100;

  // A small tick on phones that support it each time the price crosses into another band.
  const lastTier = useRef(tier);
  useEffect(() => {
    if (dragging && tier !== lastTier.current && "vibrate" in navigator && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      try { navigator.vibrate(6); } catch { /* not allowed */ }
    }
    lastTier.current = tier;
  }, [tier, dragging]);

  const clamp = (p: number) => Math.min(maxP, Math.max(minP, Math.round(p / step) * step));
  const fromPointer = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    const frac = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    onPick(clamp(face * (METER_MIN + frac * span)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const delta = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -5 * step, PageUp: 5 * step }[e.key];
    if (delta) { e.preventDefault(); onPick(clamp(value + delta)); }
    else if (e.key === "Home") { e.preventDefault(); onPick(minP); }
    else if (e.key === "End") { e.preventDefault(); onPick(maxP); }
  };

  return (
    <div className="pt-1">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Price slider"
        aria-valuemin={minP / 100}
        aria-valuemax={maxP / 100}
        aria-valuenow={value / 100}
        aria-valuetext={`${formatPaise(value)}${tier ? `, ${TIER_LABEL[tier].toLowerCase()}` : ""}`}
        onKeyDown={onKey}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true); fromPointer(e.clientX); }}
        onPointerMove={(e) => { if (dragging) fromPointer(e.clientX); }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        className="group/slider relative flex h-11 cursor-grab touch-pan-y items-center rounded-full select-none focus-visible:outline-offset-4 active:cursor-grabbing"
      >
        <div ref={track} className="relative w-full [container-type:inline-size]">
          <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
            {METER_BANDS.map((b, i) => {
              const width = ((b.to - (i === 0 ? METER_MIN : METER_BANDS[i - 1].to)) / span) * 100;
              return <span key={b.tier} className={`meter-seg h-full ${b.className} ${tier === b.tier ? "opacity-100" : "opacity-30"}`} style={{ width: `${width}%` }} />;
            })}
          </div>
          {/* cqw: a share of the track's width, so the thumb moves by transform without overflowing it. */}
          <span
            aria-hidden
            className={`pointer-events-none absolute top-1/2 left-0 block size-6 rounded-full border-[3px] border-surface bg-ink ring-1 ring-control ${dragging ? "" : "meter-mark"} ${pricePaise === null ? "opacity-60" : ""}`}
            style={{ transform: `translateX(calc(${pos.toFixed(2)}cqw - 50%)) translateY(-50%) scale(${dragging ? 1.18 : 1})` }}
          />
        </div>
      </div>
      <div aria-hidden className="relative h-4 text-[11px] text-muted">
        <span className="absolute left-0">cheaper</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${((1 - METER_MIN) / span) * 100}%` }}>face value</span>
        <span className="absolute right-0">{pricePaise === null ? "slide to set" : "pricier"}</span>
      </div>
    </div>
  );
}

function dealSummary(negotiable: boolean, bulkMin: number, bulkPrice: number | null): string {
  const bits = [negotiable ? "Open to offers" : "Fixed price"];
  if (bulkMin >= 2 && bulkPrice !== null) bits.push(`${bulkMin}+ for ${formatPaise(bulkPrice)} each`);
  return bits.join(" · ");
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="flex flex-col gap-4">
      <h2 id={`step-${n}`} className="flex items-center gap-3 font-display text-xl font-bold tracking-[-0.01em]">
        <span aria-hidden className={`num grid size-7 place-items-center rounded-full text-[13px] font-semibold transition-colors duration-300 ${done ? "bg-accent text-white" : "bg-primary text-on-primary"}`}>
          {done ? <Check key="done" className="tick-in size-4" strokeWidth={3} /> : <span key="n" className="tick-in">{n}</span>}
        </span>
        {title}
        {done && <span className="sr-only">(done)</span>}
      </h2>
      {children}
    </section>
  );
}

function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 place-items-center rounded-[var(--radius-control)] border border-control bg-surface transition-transform duration-150 hover:border-control-hover active:scale-90 disabled:opacity-40 sm:size-10"
    >
      {children}
    </button>
  );
}

function More({ title, sub, open, children }: { title: string; sub: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-[10px] border border-border bg-surface open:border-control">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold">{title}</span>
          <span className="block truncate text-[13px] text-muted">{sub}</span>
        </span>
        <ChevronDown className="size-4 flex-none text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="flex flex-col gap-5 border-t border-border px-4 pt-4 pb-5">{children}</div>
    </details>
  );
}

/** What the price says to a buyer, said back to the seller as they type. */
function PriceHint({ tier, saving, face, capped }: { tier: ReturnType<typeof dealFor>["tier"]; saving: number | null; face: number | null; capped: boolean }) {
  if (capped && face !== null) {
    return (
      <span>
        Max {formatPaise(face)} here (face value).
        {tier && <span className={`ml-1 font-medium ${PRICE_TONE[tier]}`}>{TIER_LABEL[tier]}{saving ? `, ${saving}% under` : ""}.</span>}
      </span>
    );
  }
  if (!tier || face === null) return <span>What you want for each ticket.</span>;
  const words: Record<NonNullable<typeof tier>, string> = {
    steal: `${saving}% under face value. This will go fast.`,
    good: `${saving}% under face value. Buyers will notice.`,
    fair: "Around face value. Fair.",
    high: "Above face value. Some buyers will scroll past.",
    steep: "Well above face value. Expect fewer requests.",
  };
  return <span className={`font-medium ${PRICE_TONE[tier]}`}>{words[tier]}</span>;
}
