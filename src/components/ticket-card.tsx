import Image from "next/image";
import Link from "@/components/ui/link";
import { eventPhoto } from "@/lib/event-photos";
import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { CheckCircle2, Clock, Flame, HandCoins, Sparkles } from "lucide-react";
import { FORMAT_LABEL, type ListingStatus, type TicketFormat } from "@/lib/listing-rules";
import { dealFor, REF_LABEL, type PriceTier } from "@/lib/deal";
import { countdown, daysUntil, formatEventDate, TIME_ZONE } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { confirmedLabel } from "@/lib/confirmed";
import { bandStyle } from "@/lib/tint";
import { CollegeMark } from "./college-mark";
import { FixtureTag, StatusPill } from "./listing-bits";
import { FORMAT_ICON } from "./format-icon";
import { NumberRoll } from "./ui/number-roll";

export interface TicketData {
  id: string;
  eventId: string;
  eventName: string;
  eventStartsAt: Date;
  eventDateTentative?: boolean;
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
  /** The college that runs the event, when it isn't the viewer's own. */
  eventHostCollege?: string | null;
  /** Show this college's logo on the ticket instead of writing its name. */
  college?: string;
  /** For the photo across the top: the event's kind, its picked photo, or its own cover. */
  eventCategory?: string;
  eventPhoto?: number | null;
  eventCoverVersion?: number | null;
  /** When the seller last said "still have it". */
  confirmedAt?: Date | null;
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

const DEAD = new Set<ListingStatus>(["sold", "expired", "unavailable", "removed", "rejected"]);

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
    showEvent && listing.eventHostCollege && !listing.college ? `at ${listing.eventHostCollege}` : null,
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
  // Said in words too: a price well over the odds shouldn't only be a colour.
  const above = live && !pricePending && face !== null && listing.askingPricePaise > face ? listing.askingPricePaise - face : 0;
  // How soon, only when it's within a week (real dates, so the nudge is honest).
  const until = showEvent && live && !listing.eventDateTentative ? countdown(listing.eventStartsAt) : null;
  const soon = until && until !== "happening now" && daysUntil(listing.eventStartsAt) <= 7 ? until : null;
  const [weekday, day, month] = dateParts(listing.eventStartsAt);
  const pic = showEvent && Boolean(listing.eventCategory || listing.eventCoverVersion);

  const card = (
    <div className={`tix ${pic ? "tix-pic" : ""}`}>
      {pic ? (
        <span aria-hidden className="tix-photo">
          {listing.eventCoverVersion
            // eslint-disable-next-line @next/next/no-img-element -- served by our own cover route
            ? <img src={`/event-cover/${listing.eventId}?v=${listing.eventCoverVersion}`} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            : <Image src={eventPhoto(listing.eventCategory, listing.eventId, listing.eventPhoto)} alt="" fill placeholder="blur" sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" className="object-cover" />}
        </span>
      ) : <span aria-hidden className="tix-watermark"><Mark strokeWidth={1.25} /></span>}
      <div className="tix-body">
        {showEvent ? (
          <span className="tix-date" aria-hidden>
            <span className={`tix-date-day num ${listing.eventDateTentative ? "text-[1rem]! tracking-normal" : ""}`}>{listing.eventDateTentative ? "TBA" : day}</span>
            <span className="tix-date-month">{month}</span>
            <span className="tix-date-week">{listing.eventDateTentative ? "Expected" : weekday}</span>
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
            {showEvent && <span className="sr-only">{formatEventDate(listing.eventStartsAt, listing.eventDateTentative)} · </span>}
            {meta.join(" · ")}
          </p>
          <p className="flex min-w-0 flex-wrap gap-1.5 pt-1">
            <span className="tk-chip"><Mark className="size-3" aria-hidden />{FORMAT_LABEL[f]}</span>
            {live && confirmedLabel(listing.confirmedAt) && <span className="tk-chip text-positive"><CheckCircle2 className="size-3" aria-hidden />{confirmedLabel(listing.confirmedAt)}</span>}
            {soon && <span className="tk-chip tix-soon"><Clock className="size-3" aria-hidden />{soon}</span>}
            {showEvent && listing.eventDateTentative && <span className="tk-chip">Dates TBA</span>}
            {listing.eventIsFixture && <FixtureTag />}
            {dropped && <span className="tk-chip text-price-low">↓ was {formatPaise(listing.previousPricePaise!)}</span>}
            {bulk && <span className="tk-chip text-price-low">{bulk}</span>}
            {listing.priceNegotiable && <span className="tk-chip"><HandCoins className="size-3" aria-hidden />open to offers</span>}
          </p>
        </div>
        {showEvent && listing.college && <CollegeMark shortName={listing.college} className="h-11 self-center" />}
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
              {above > 0 && <span className="text-[13px] font-semibold text-price-steep">{formatPaise(above)} above face value</span>}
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
                {pricePending ? "₹ —" : <NumberRoll rollIn={!roll} text={formatPaise(listing.askingPricePaise)} />}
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

  // Sold, expired and taken-down tickets lose their colour, so what's still live stands out.
  const dead = status !== undefined && DEAD.has(status);
  const style = (dead ? { "--band": "var(--color-surface)", "--band-strong": "var(--color-raised)", "--band-ink": "var(--color-muted)" } : bandStyle(listing.eventId)) as CSSProperties;
  return (
    <div className="flex h-full flex-col gap-2">
      <div data-tilt={href ? "" : undefined} className="relative min-w-0 flex-1">
        {href ? (
          <Link href={href} style={style} className="tk-link group relative block h-full rounded-[20px] focus-visible:outline-offset-4">
            {/* The tapped ticket grows into the listing's own header (listings/[id]). */}
            <ViewTransition name={`ticket-${listing.id}`} share="morph" default="none">{card}</ViewTransition>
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
export function dateParts(d: Date): [string, string, string] {
  return [WEEKDAY.format(d), DAY.format(d), MONTH.format(d)];
}
