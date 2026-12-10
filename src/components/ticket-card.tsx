import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Clock, Flame, HandCoins, Sparkles } from "lucide-react";
import { FORMAT_LABEL, type ListingStatus, type TicketFormat } from "@/lib/listing-rules";
import { dealFor, REF_LABEL, type PriceTier } from "@/lib/deal";
import { countdown, daysUntil, formatDate, TIME_ZONE } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { bandStyle } from "@/lib/tint";
import { FixtureTag, StatusPill } from "./listing-bits";
import { FORMAT_ICON } from "./format-icon";
import { NumberRoll } from "./ui/number-roll";

export interface TicketData {
  id: string;
  eventId: string;
  eventName: string;
  eventStartsAt: Date;
  eventIsFixture?: boolean;
  ticketTypeName: string;
  format: TicketFormat;
  quantity: number;
  askingPricePaise: number;
  faceValuePaise?: number | null;
  priceNegotiable?: boolean;
  bulkMinQuantity?: number | null;
  bulkPricePaise?: number | null;
  meetupArea?: string | null;
  marketMedianPaise?: number | null;
  marketCount?: number | null;
  /** The price before a recent cut (the query only returns it for a week). */
  previousPricePaise?: number | null;
}

export const PRICE_TONE: Record<PriceTier, string> = {
  steal: "text-price-low",
  good: "text-price-low",
  fair: "text-ink",
  high: "text-price-high",
  steep: "text-price-steep",
};

/**
 * A listing drawn as a ticket, the same on every screen: the details on top (a date block, the
 * event, the facts), a tear line with a bite on each side, and the stub across the bottom with
 * the price. The event's tint carries it; a large faint mark of the kind of ticket fills the
 * corner. Everything shown is real data: the struck-through price is the official face value,
 * the countdown is the real date, no invented urgency. Styles: globals.css, "Ticket card".
 */
export function TicketCard({
  listing,
  status,
  href,
  aside,
  save,
  showEvent = true,
  pricePending = false,
  roll = false,
}: {
  listing: TicketData;
  /** Shown instead of the price when the listing is not simply available. */
  status?: ListingStatus;
  href?: string;
  /** Shown under the card (e.g. a requests count). */
  aside?: ReactNode;
  /** The save heart, placed inside the card's top-right corner. */
  save?: ReactNode;
  showEvent?: boolean;
  /** Preview with no price typed yet: shows a dash. */
  pricePending?: boolean;
  /** Roll the price digits when it changes (the sell form's live preview). Plain text otherwise. */
  roll?: boolean;
}) {
  const live = !status || status === "active";
  const deal = live && !pricePending ? dealFor({ ...listing, faceValuePaise: listing.faceValuePaise ?? null }) : null;
  const meta = [
    showEvent ? listing.ticketTypeName : null,
    `${listing.quantity} ${listing.quantity === 1 ? "ticket" : "tickets"}`,
    showEvent ? null : listing.meetupArea,
  ].filter(Boolean);
  const title = showEvent ? listing.eventName : listing.ticketTypeName;
  const bulk = listing.bulkMinQuantity && listing.bulkPricePaise !== null && listing.bulkPricePaise !== undefined
    ? `${listing.bulkMinQuantity}+ for ${formatPaise(listing.bulkPricePaise)} each`
    : null;
  const f = listing.format;
  const Mark = FORMAT_ICON[f];
  const dropped = live && !pricePending && listing.previousPricePaise != null && listing.previousPricePaise > listing.askingPricePaise;
  // The official face value, struck through, when this costs less: a real anchor, never the
  // seller's own "what I paid".
  const face = listing.faceValuePaise != null && listing.faceValuePaise > 0 ? listing.faceValuePaise : null;
  const anchor = face !== null && listing.askingPricePaise < face ? face : null;
  // How soon, only when it's within a week (real dates, so the nudge is honest).
  const until = showEvent && live ? countdown(listing.eventStartsAt) : null;
  const soon = until && until !== "happening now" && daysUntil(listing.eventStartsAt) <= 7 ? until : null;
  const [weekday, day, month] = dateParts(listing.eventStartsAt);

  const card = (
    <div className="tix">
      <span aria-hidden className="tix-watermark"><Mark strokeWidth={1.25} /></span>
      <div className="tix-body">
        {showEvent ? (
          <span className="tix-date" aria-hidden>
            <span className="tix-date-day num">{day}</span>
            <span className="tix-date-month">{month}</span>
            <span className="tix-date-week">{weekday}</span>
          </span>
        ) : (
          <span aria-hidden className="tix-date">
            <Mark className="size-6" strokeWidth={1.9} />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* Only the title makes room for the heart; the lines under it use the full width. */}
          <p className={`line-clamp-2 text-[16px] leading-snug font-semibold tracking-[-0.015em] [overflow-wrap:anywhere] text-ink ${save ? "pr-11" : ""}`}>{title}</p>
          <p className="text-[13px] text-[var(--band-ink)]">
            {showEvent && <span className="sr-only">{formatDate(listing.eventStartsAt)} · </span>}
            {meta.join(" · ")}
          </p>
          <p className="flex min-w-0 flex-wrap gap-1.5 pt-1">
            <span className="tk-chip"><Mark className="size-3" aria-hidden />{FORMAT_LABEL[f]}</span>
            {soon && <span className="tk-chip tix-soon"><Clock className="size-3" aria-hidden />{soon}</span>}
            {listing.eventIsFixture && <FixtureTag />}
            {dropped && <span className="tk-chip text-price-low">↓ was {formatPaise(listing.previousPricePaise!)}</span>}
            {bulk && <span className="tk-chip text-price-low">{bulk}</span>}
            {listing.priceNegotiable && <span className="tk-chip"><HandCoins className="size-3" aria-hidden />open to offers</span>}
          </p>
        </div>
      </div>
      <div className="tix-stub">
        {live ? (
          <>
            <span className="flex min-w-0 flex-col items-start gap-1">
              {deal?.alert && (
                <span className="tix-deal" title={deal.saving ? `${deal.saving}% under ${REF_LABEL[deal.ref!.source]}` : undefined}>
                  {deal.tier === "steal" ? <Flame className="size-3" aria-hidden /> : <Sparkles className="size-3" aria-hidden />}
                  {deal.tier === "steal" ? "steal" : "good deal"}
                  {deal.saving ? <span className="font-medium">· {deal.saving}% off</span> : null}
                </span>
              )}
              {face !== null ? (
                <span className="text-[12px] text-[var(--band-ink)]">
                  face value{" "}
                  {anchor !== null ? <s className="num" aria-label={formatPaise(face)}>{formatPaise(face)}</s> : <span className="num">{formatPaise(face)}</span>}
                </span>
              ) : !deal?.alert ? (
                <span className="text-[12px] text-[var(--band-ink)]">{listing.quantity} {listing.quantity === 1 ? "ticket" : "tickets"} available</span>
              ) : null}
            </span>
            <span className="flex flex-col items-end">
              <span className={`tix-price num ${deal?.tier ? PRICE_TONE[deal.tier] : "text-ink"}`}>
                {pricePending ? "₹ —" : roll ? <NumberRoll text={formatPaise(listing.askingPricePaise)} /> : formatPaise(listing.askingPricePaise)}
              </span>
              <span className="text-[12px] text-[var(--band-ink)]">{listing.quantity > 1 ? "each" : "asking"}</span>
            </span>
          </>
        ) : (
          <>
            <span className="num text-[15px] font-semibold text-[var(--band-ink)]">{formatPaise(listing.askingPricePaise)}{listing.quantity > 1 ? " each" : ""}</span>
            <StatusPill status={status!} />
          </>
        )}
      </div>
    </div>
  );

  const style = bandStyle(listing.eventId) as CSSProperties;
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="relative min-w-0 flex-1">
        {href ? (
          <Link href={href} style={style} className="tk-link group relative block h-full rounded-[20px] focus-visible:outline-offset-4">
            {card}
          </Link>
        ) : (
          <div style={style} className="tk-link group relative h-full">
            {card}
          </div>
        )}
        {save && <div className="tix-save">{save}</div>}
      </div>
      {aside && <div className="flex justify-end">{aside}</div>}
    </div>
  );
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, weekday: "short" });
const DAY = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, day: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, month: "short" });

/** ["Sat", "12", "Dec"] in campus time, for the date block. */
function dateParts(d: Date): [string, string, string] {
  return [WEEKDAY.format(d), DAY.format(d), MONTH.format(d)];
}
