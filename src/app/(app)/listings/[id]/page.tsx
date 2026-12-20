import type { Metadata } from "next";
import { ViewTransition } from "react";
import { EntryRuleCard } from "@/components/entry-rule";
import { confirmedLabel } from "@/lib/confirmed";
import { mailOn } from "@/server/mail";
import { PriceLook } from "@/components/price-look";
import { MomentOnArrival } from "@/components/moment";
import { NumberRoll } from "@/components/ui/number-roll";
import Image from "next/image";
import Link from "@/components/ui/link";
import { eventPhoto } from "@/lib/event-photos";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarDays, CheckCircle2, Clock, Eye, Flame, Hand, Lock, MapPin, MessageCircle, Sparkles, Zap } from "lucide-react";
import { requireBrowser } from "@/server/auth/viewer";
import { displayStatus, getListing, moreFromEvent, sellerStats } from "@/server/listings";
import { TicketCard } from "@/components/ticket-card";
import { myInquiryFor } from "@/server/inquiries";
import { FORMAT_LABEL, HANDOVER_LABEL, STATUS_LABEL, sellerCan, type TicketFormat } from "@/lib/listing-rules";
import { dealFor, REF_LABEL } from "@/lib/deal";
import { formatMonthYear, formatDateTime, formatEventDateTime, formatLongDate, relativeTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { bandStyle } from "@/lib/tint";
import { ContactForm, OwnerActions, ReportForm } from "./listing-panels";
import { FixtureTag, StatusPill } from "@/components/listing-bits";
import { PRICE_TONE } from "@/components/ticket-card";
import { SaveButton } from "@/components/save-button";
import { coverUrl } from "@/server/event-covers";
import { KeyValue, Notice, Panel } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { privateProfile } from "@/server/profile";
import { TrackView } from "@/components/track";
import { ShareButton } from "@/components/share-button";
import { RequestSent } from "@/components/request-sent";
import { StickyRequest } from "@/components/sticky-request";

export const metadata: Metadata = { title: "Listing" };

// What to check before paying, by kind of ticket.
const CHECK_TIP: Record<TicketFormat, string> = {
  wristband: "Look at the wristband before you pay: uncut, unworn, the right event.",
  paper: "Look at the ticket before you pay: right event, right date, stub not torn off.",
  qr: "Get the QR before you pay and check the name and date on it. A screenshot can be sent to more than one person.",
  email: "Check the booking email shows the right event, and whether the name on it is checked at entry.",
  app: "Have the seller start the transfer in the app, and accept it before you pay.",
  pass: "Check the pass in person before you pay: right event, nobody else's photo on it.",
  token: "Count the tokens and check they're for this event before you pay.",
  other: "Check the ticket before you pay.",
};

const SAVED: Record<string, string> = {
  publish: "Your listing is live. We'll show requests in Inquiries.",
  draft: "Saved as a draft. Publish it when you're ready.",
  review: "Sent for a quick policy check. You'll see it go live here once a moderator approves it.",
  edited: "Changes saved.",
};

export default async function ListingPage({ params, searchParams }: PageProps<"/listings/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const viewer = await requireBrowser(`/listings/${id}`);
  const listing = await getListing(viewer.id, id);
  if (!listing) notFound();

  const status = displayStatus(listing);
  const mine = listing.sellerId === viewer.id;
  const inquiry = mine ? null : await myInquiryFor(viewer.id, listing.id);
  const saved = typeof sp.saved === "string" ? SAVED[sp.saved] : undefined;
  const style = bandStyle(listing.eventId) as React.CSSProperties;
  const deal = dealFor(listing);
  // The buyer's own saved number, for the "share if they say yes" choice.
  const [priv, stats, more] = await Promise.all([
    mine ? null : privateProfile(viewer.id),
    sellerStats(viewer.id, listing.sellerId),
    moreFromEvent(viewer.id, listing),
  ]);

  return (
    <>
      {!mine && <TrackView name="listing_viewed" listingId={listing.id} eventId={listing.eventId} />}
      {/* Phones: the actions get their own row, so the breadcrumb keeps its full width. */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <nav aria-label="Breadcrumb" className="[&_a]:tap min-w-0 truncate text-sm text-muted">
          <Link href="/tickets" className="hover:text-ink">Tickets</Link>
          <span aria-hidden> / </span>
          <Link href={`/events/${listing.eventSlug}`} className="hover:text-ink">{listing.eventName}</Link>
        </nav>
        {status === "active" && (
          <div className="flex flex-none flex-wrap items-center gap-2">
          {!mine && <SaveButton listingId={listing.id} saved={Boolean(listing.saved)} label />}
          {/* Owners get their two most-used moves up top instead of below the fold. */}
          {mine && sellerCan("edit", status) && (
            <ButtonLink href={`/listings/${listing.id}/edit#askingPrice`} variant="secondary" size="sm">Change price</ButtonLink>
          )}
          {mine && <ButtonLink href="#manage" variant="secondary" size="sm">Manage</ButtonLink>}
          {viewer.platform && (
            <ButtonLink href={`/admin/users/${listing.sellerId}`} variant="secondary" size="sm">Owner controls</ButtonLink>
          )}
          <ShareButton
            path={`/e/${listing.eventSlug}`}
            title={`${listing.eventName} on ResTix`}
            text={`${listing.ticketTypeName} for ${listing.eventName}, ${formatPaise(listing.askingPricePaise)}${listing.quantity > 1 ? " each" : ""}. Sign in with your college email to see it.`}
          />
          </div>
        )}
      </div>

      {saved && mine && (
        <div className="pop relative mb-5">
          {/* Going live is the moment worth a little party; drafts and edits just get the note. */}
          {sp.saved === "publish" && <MomentOnArrival once={`live:${listing.id}:${listing.version}`} title="You're live." text="Requests show up in Inquiries. Your number stays hidden till you say yes." />}
          <Notice tone="success" title={saved}>
            <Link href={`/sell?from=${listing.id}`} className="font-medium underline">List another like this</Link>
            {" · "}
            <Link href="/selling" className="font-medium underline">See all my listings</Link>
          </Notice>
        </div>
      )}

      {/* The object header is the ticket itself: body, perforation, stub. */}
      <Link href={`/events/${listing.eventSlug}`} aria-label={`${listing.eventName}: event page`} className="group relative block h-36 overflow-hidden rounded-t-[22px] bg-raised sm:h-52">
        {listing.eventCoverVersion ? (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own cover route
          <img src={coverUrl(listing.eventId, listing.eventCoverVersion)} alt="" className="size-full object-cover transition-transform duration-1000 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]" />
        ) : (
          <Image src={eventPhoto(listing.eventCategory, listing.eventId, listing.eventPhoto)} alt="" fill placeholder="blur" sizes="(min-width: 1180px) 1120px, 100vw" className="object-cover transition-transform duration-1000 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]" />
        )}
      </Link>
      <ViewTransition name={`ticket-${listing.id}`} share="morph" default="none">
      <header style={style} className={`mb-6 flex flex-col overflow-hidden sm:flex-row rounded-b-[22px]`}>
        <div className="flex-1 bg-[var(--band)] px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-center gap-2">
            {status !== "active" && <StatusPill status={status} />}
            <span className="inline-flex h-6 items-center rounded-full bg-surface/70 px-2.5 text-[12px] font-semibold text-[var(--band-ink)]">{FORMAT_LABEL[listing.format]}</span>
            {listing.eventIsFixture && <FixtureTag />}
            {status === "active" && confirmedLabel(listing.confirmedAt) && <span className="inline-flex h-6 items-center gap-1 rounded-full bg-positive-soft px-2.5 text-[12px] font-semibold text-positive-ink"><CheckCircle2 className="size-3.5" aria-hidden /> {confirmedLabel(listing.confirmedAt)}</span>}
          </div>
          <h1 className="mt-3 font-display text-[28px] leading-[1.05] font-extrabold tracking-[-0.02em] text-balance [overflow-wrap:anywhere] sm:text-[38px]">{listing.eventName}</h1>
          <p className="mt-2 text-[15px] text-[var(--band-ink)]">
            {listing.ticketTypeName} · {listing.quantity} {listing.quantity === 1 ? "ticket" : "tickets"}
          </p>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-[var(--band-ink)]">
            <li className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />{formatEventDateTime(listing.eventStartsAt, listing.eventDateTentative)}</li>
            {(listing.eventVenue || listing.eventHostCollege) && <li className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{[listing.eventVenue, listing.eventHostCollege].filter(Boolean).join(", ")}</li>}
          </ul>
        </div>
        <div className="flex items-center justify-between gap-6 border-t-2 border-dashed border-[color-mix(in_oklab,var(--band-ink)_30%,transparent)] bg-[var(--band-strong)] px-5 py-4 sm:w-64 sm:flex-col sm:items-end sm:justify-center sm:border-t-0 sm:border-l-2 sm:px-7 sm:py-6">
          <div className="sm:text-right">
            <p className={`num font-display text-4xl leading-none font-extrabold ${deal.tier ? PRICE_TONE[deal.tier] : ""}`}><NumberRoll text={formatPaise(listing.askingPricePaise)} /></p>
            <p className="mt-1.5 text-[13px] text-[var(--band-ink)]">
              {listing.quantity > 1 ? "per ticket" : "asking"}
              {listing.priceNegotiable ? " · open to offers" : " · fixed price"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 text-right text-[13px] text-[var(--band-ink)]">
            {listing.bulkMinQuantity && listing.bulkPricePaise !== null && (
              <span className="font-semibold text-price-low">{listing.bulkMinQuantity}+ for {formatPaise(listing.bulkPricePaise)} each</span>
            )}
            {deal.ref && <span>{deal.ref.source === "face" ? `face value ${formatPaise(deal.ref.paise)}` : `going rate ~${formatPaise(deal.ref.paise)}`}</span>}
          </div>
        </div>
      </header>
      </ViewTransition>

      {status === "active" && deal.alert && !mine && (
        <div className="deal-banner mb-6 flex items-center gap-3 rounded-[12px] bg-buy px-4 py-3 text-white">
          {deal.tier === "steal" ? <Flame className="size-5 flex-none" aria-hidden /> : <Sparkles className="size-5 flex-none" aria-hidden />}
          <p className="text-[15px]">
            <span className="font-bold">{deal.tier === "steal" ? "Steal alert." : "Good deal alert."}</span>{" "}
            {deal.saving}% under {REF_LABEL[deal.ref!.source]}.
          </p>
        </div>
      )}

      {status === "active" && !mine && deal.ref?.source === "face" && listing.askingPricePaise > deal.ref.paise && (
        <p className="mb-6 rounded-[12px] border border-border bg-surface px-4 py-3 text-[15px]">
          <span className="font-semibold text-price-steep">{formatPaise(listing.askingPricePaise - deal.ref.paise)} above face value.</span>{" "}
          {listing.priceNegotiable ? "This seller takes offers, so try one." : "Have a look at the other listings first."}
        </p>
      )}
      {!mine && (listing.entryRule !== "unconfirmed" || listing.entryNote || listing.eventHostCollege) && (
        <EntryRuleCard className="mb-6" rule={listing.entryRule} note={listing.entryNote} host={listing.eventHostCollege ?? null} outsider={Boolean(listing.eventHostCollege)} />
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div className="flex flex-col gap-6">
          {status === "active" && <PriceLook pricePaise={listing.askingPricePaise} facePaise={listing.faceValuePaise} others={more.map((m) => m.askingPricePaise)} />}
          {/* The deal from here on, in the order it happens. Safety sits inside the steps, where it's needed. */}
          {!mine && (
            <section aria-labelledby="goes-heading" className="rounded-[22px] border border-border bg-surface p-5 sm:p-6">
              <h2 id="goes-heading" className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">how this goes</h2>
              <ol className="mt-5 flex flex-col">
                {([
                  [Hand, "Ask for it", "They see your name and what you want. Not your email, not your number."],
                  [MessageCircle, "They say yes", "You get a way to reach each other, and nobody else does."],
                  [MapPin, "Meet somewhere public", "The main gate, a café, the library steps. Or they send it over, if it's a QR or email ticket."],
                  [Eye, "Look at the ticket, then pay", `${CHECK_TIP[listing.format]} ResTix doesn't check tickets and can't get money back.`],
                ] as const).map(([Icon, title, text], i) => (
                  <li key={title} className="relative flex gap-4 pb-6 last:pb-0 not-last:before:absolute not-last:before:top-11 not-last:before:bottom-0 not-last:before:left-[21px] not-last:before:border-l-2 not-last:before:border-dashed not-last:before:border-border">
                    <span aria-hidden className={`grid size-11 flex-none place-items-center rounded-full ${i === 3 ? "bg-notice-soft text-notice-ink" : "bg-accent-soft text-accent-strong"}`}><Icon className="size-5" /></span>
                    <span className="min-w-0 pt-1"><span className="block text-[16px] leading-snug font-semibold">{title}</span><span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{text}</span></span>
                  </li>
                ))}
              </ol>
              <p className="mt-5 border-t border-rule pt-4 text-[13px] text-muted">
                <span className="font-semibold text-ink-soft">What&apos;s verified:</span> the seller&apos;s college email, not their enrolment.{listing.reviewedAt ? " A moderator approved this listing, which isn't the same as checking the ticket." : ""} <Link href="/safety" className="underline">Staying safe</Link>
              </p>
            </section>
          )}
          <Panel className="p-5 sm:p-6">
            <h2 className="mb-2 font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">the details</h2>
            <KeyValue
              items={[
                { label: "How", value: HANDOVER_LABEL[listing.handoverMethod] },
                { label: "Where", value: listing.meetupArea ?? <span className="text-muted">{mine ? "You agree it with each buyer" : "Agree with the seller"}</span> },
                { label: "Listing closes", value: <span title={formatLongDate(listing.expiresAt)}>{formatDateTime(listing.expiresAt)}</span> },
                { label: "Listed", value: relativeTime(listing.publishedAt ?? listing.createdAt) },
              ]}
            />
            {listing.handoverNotes && (
              <div className="mt-4">
                <p className="text-[13px] text-muted">About the handover</p>
                <p className="mt-0.5 text-[15px] leading-relaxed whitespace-pre-line">{listing.handoverNotes}</p>
              </div>
            )}
            {listing.sellerNotes && (
              <div className="mt-4 border-t border-rule pt-4">
                <h3 className="mb-1 text-sm font-medium text-muted">From the seller</h3>
                <p className="text-[15px] leading-relaxed whitespace-pre-line">{listing.sellerNotes}</p>
              </div>
            )}
          </Panel>
        </div>

        <aside className="flex flex-col gap-6 lg:sticky lg:top-8 lg:self-start">
          <Panel className="p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold">{mine ? "Your listing" : "Seller"}</h2>
            <div className="mt-3 flex items-start gap-3">
              <span aria-hidden className="flex size-11 flex-none items-center justify-center rounded-full bg-[var(--band-strong)] text-[17px] font-semibold text-[var(--band-ink)]" style={style}>
                {listing.sellerName.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="truncate text-[16px] font-semibold leading-tight">{listing.sellerName}</p>
                <p className="mt-1 text-[13px] text-muted">
                  {listing.sellerCollege && <><span className="whitespace-nowrap font-medium text-ink-soft">{listing.sellerCollege}</span>{" · "}</>}
                  <span className="whitespace-nowrap">Joined {formatMonthYear(listing.sellerMemberSince)}</span>
                  {" · "}
                  <span className="whitespace-nowrap">{listing.sellerActiveListings} live {listing.sellerActiveListings === 1 ? "listing" : "listings"}</span>
                </p>
              </div>
            </div>
            {/* Track record and the verified email, as one row of facts under the name. */}
            <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium">
              {listing.sellerVerified && (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-positive-soft px-2.5 text-positive-ink"><BadgeCheck className="size-3.5" aria-hidden /> College email verified</span>
              )}
              {stats.handovers > 0 && (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-positive-soft px-2.5 text-positive-ink"><CheckCircle2 className="size-3.5" aria-hidden /> {stats.handovers} {stats.handovers === 1 ? "handover" : "handovers"} done</span>
              )}
              {stats.medianReplyMinutes !== null && (
                <span className="inline-flex h-7 items-center gap-1 rounded-full bg-raised px-2.5 text-ink"><Zap className="size-3.5" aria-hidden /> {replyTime(stats.medianReplyMinutes)}</span>
              )}
              {stats.handovers === 0 && stats.medianReplyMinutes === null && (
                <span className="inline-flex h-7 items-center rounded-full bg-raised px-2.5 font-normal text-muted">New on ResTix</span>
              )}
            </p>

            <div className="mt-5 border-t border-rule pt-5">
              {mine ? (
                <div className="flex flex-col gap-3">
                  {listing.statusReason && (status === "removed" || status === "rejected" || listing.statusReason.startsWith("Changed by ResTix")) && (
                    <Notice tone="warning" title={STATUS_LABEL[status]}>{listing.statusReason}</Notice>
                  )}
                  {listing.buyerCollegeNames.length > 0 && (
                    <p className="rounded-[10px] bg-raised px-3 py-2.5 text-[13px]">
                      Only students from {listing.buyerCollegeNames.join(", ")} can see and ask for this.
                    </p>
                  )}
                  {sellerCan("edit", status) && (
                    <ButtonLink href={`/listings/${listing.id}/edit`} variant="secondary">Edit details</ButtonLink>
                  )}
                  {(status === "sold" || status === "unavailable" || status === "expired") && (
                    <ButtonLink href={`/sell?from=${listing.id}`} variant="primary">List it again</ButtonLink>
                  )}
                  <div id="manage" className="scroll-mt-20">
                    <OwnerActions listingId={listing.id} version={listing.version} status={status} />
                  </div>
                  <p className="flex gap-2 text-[13px] text-muted">
                    <Lock className="mt-0.5 size-4 flex-none" aria-hidden />
                    Your number stays private. A buyer only gets your WhatsApp after you accept their request.
                  </p>
                </div>
              ) : inquiry && inquiry.status === "pending" ? (
                <RequestSent
                  quantity={inquiry.quantityRequested}
                  offerPaise={inquiry.offerPaise}
                  askingPricePaise={listing.askingPricePaise}
                  eventSlug={listing.eventSlug}
                  eventName={listing.eventName}
                  alerts={mailOn() ? { on: priv?.emailAlerts ?? false } : null}
                />
              ) : inquiry && inquiry.status === "accepted" ? (
                <Notice tone="success" title="The seller said yes">
                  Their contact details are in <Link href="/inquiries" className="font-medium underline">Inquiries</Link>.
                </Notice>
              ) : status !== "active" ? (
                <p className="text-sm text-muted">This listing is {STATUS_LABEL[status].toLowerCase()}, so you can&apos;t contact the seller about it.</p>
              ) : viewer.access !== "ok" ? (
                <Notice tone="warning">Your account can&apos;t contact sellers right now. See your account page.</Notice>
              ) : (
                <div id="request" className="scroll-mt-20">
                <ContactForm
                  listingId={listing.id}
                  maxQuantity={listing.quantity}
                  sellerName={listing.sellerName}
                  negotiable={listing.priceNegotiable}
                  askingPricePaise={listing.askingPricePaise}
                  bulkMinQuantity={listing.bulkMinQuantity}
                  bulkPricePaise={listing.bulkPricePaise}
                  savedWhatsapp={priv?.whatsappNumber ?? null}
                />
                <StickyRequest target="request" price={formatPaise(listing.askingPricePaise)} unit={listing.quantity > 1 ? "per ticket" : "asking price"} />
                </div>
              )}
            </div>
          </Panel>

          {!mine && (
            <div className="flex flex-col gap-3 px-1">
              <p className="flex gap-2 text-[13px] text-muted">
                <Clock className="mt-0.5 size-4 flex-none" aria-hidden />
                ResTix doesn&apos;t handle payments. Pay at the handover, in person, after you&apos;ve seen the ticket.
              </p>
              {viewer.access === "ok" && <ReportForm listingId={listing.id} />}
            </div>
          )}
        </aside>
      </div>

      {more.length > 0 && (
        <section aria-labelledby="more-heading" className="mt-12">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="more-heading" className="font-display text-2xl font-bold tracking-[-0.02em]">More for {listing.eventName}</h2>
            <Link href={`/events/${listing.eventSlug}`} className="text-sm text-muted underline-offset-4 hover:text-ink hover:underline">See all</Link>
          </div>
          <ul className="rise-list grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {more.map((l) => (
              <li key={l.id}>
                <TicketCard listing={l} href={`/listings/${l.id}`} showEvent={false} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** "Usually replies within an hour", from the median minutes to answer a request. */
function replyTime(minutes: number): string {
  if (minutes < 60) return "Usually replies within an hour";
  if (minutes < 6 * 60) return "Usually replies within a few hours";
  if (minutes < 24 * 60) return "Usually replies within a day";
  return "Usually replies within a few days";
}
