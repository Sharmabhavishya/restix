import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { CalendarDays, CalendarPlus, MapPin, Users } from "lucide-react";
import { requireBrowser } from "@/server/auth/viewer";
import { getEventBySlug } from "@/server/events";
import { displayStatus, priceCheck, searchListings } from "@/server/listings";
import { eventDateBlock, formatDateTime, formatEventDateRange, formatEventDateTime, formatTime } from "@/lib/format";
import { NumberRoll } from "@/components/ui/number-roll";
import { formatPaise } from "@/lib/money";
import { FORMAT_LABEL } from "@/lib/listing-rules";
import { FORMAT_ICON } from "@/components/format-icon";
import { TicketCard } from "@/components/ticket-card";
import { EmptyState, Notice, Panel } from "@/components/ui/bits";
import { buttonClass } from "@/components/ui/button";
import { TrackView } from "@/components/track";
import { ShareButton } from "@/components/share-button";
import { EventPoster } from "@/components/event-poster";
import { EntryRuleCard } from "@/components/entry-rule";
import { WantDetails } from "@/components/want-details";
import { DemandPanel } from "@/components/demand-panel";
import { eventDemand, myWant } from "@/server/wants";
import { privateProfile } from "@/server/profile";
import { mailOn } from "@/server/mail";
import { WantButton } from "@/components/want-button";
import { SaveButton } from "@/components/save-button";

export const metadata: Metadata = { title: "Event" };

export default async function EventPage({ params }: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  const viewer = await requireBrowser(`/events/${slug}`);
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) notFound();
  const event = await getEventBySlug(viewer.id, slug);
  if (!event) notFound();
  const { items, total } = await searchListings(viewer.id, { event: slug, sort: "price_asc" });
  const [want, demand, priv, prices] = await Promise.all([event.iWant ? myWant(viewer.id, event.id) : null, eventDemand(viewer.id, event.id), event.iWant ? privateProfile(viewer.id) : null, priceCheck(viewer.id, event.id)]);
  const resaleOk = event.transferPolicy === "allowed" || event.transferPolicy === "face_value_only";
  const canList = resaleOk && (event.status === "scheduled" || event.status === "postponed") && (event.endsAt ?? event.startsAt) > new Date();

  return (
    <>
      <TrackView name="event_viewed" eventId={event.id} />
      <div className="mb-4 flex items-center justify-between gap-4">
        <nav aria-label="Breadcrumb" className="[&_a]:tap text-sm text-muted">
          <Link href="/events" className="hover:text-ink">Events</Link>
        </nav>
        <ShareButton path={`/e/${event.slug}`} title={`${event.name} on ResTix`} text={`Tickets for ${event.name} on ResTix. Sign in with your college email to see them.`} />
      </div>
      <div className="mb-6">
        <EventPoster event={event} size="hero">
          {canList && <WantButton eventId={event.id} wanted={Boolean(event.iWant)} count={event.wantCount ?? 0} />}
          {canList && (
            <Link href={`/sell?event=${event.slug}`} className="inline-flex h-10 items-center rounded-full bg-surface/95 px-3.5 text-[13px] font-semibold text-ink transition-transform motion-safe:hover:scale-[1.03] sm:h-8">
              Sell yours
            </Link>
          )}
        </EventPoster>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-1">
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
            <li className="flex items-center gap-1.5">
              <CalendarDays className="size-4" aria-hidden />
              {event.dateTentative
                ? formatEventDateTime(event.startsAt, true)
                : eventDateBlock(event.startsAt, event.endsAt, false).multi
                  ? `${formatEventDateRange(event.startsAt, event.endsAt, false)} · ${formatTime(event.startsAt)}`
                  : `${formatDateTime(event.startsAt)}${event.endsAt ? ` – ${formatTime(event.endsAt)}` : ""}`}
            </li>
            {event.venue && <li className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{event.venue}{event.hostCollege ? `, ${event.hostCollege}` : ""}</li>}
            {!event.venue && event.hostCollege && <li className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{event.hostCollege}</li>}
            {event.audience !== "college" && (
              <li className="flex items-center gap-1.5">
                <Users className="size-4" aria-hidden />
                {event.audience === "all" ? "Open to every college on ResTix" : `Open to ${[event.hostCollege, ...event.audienceColleges].filter(Boolean).join(", ")}${event.hostCollege ? "" : " and your college"}`}
              </li>
            )}
          </ul>
          {/* Real events only: the .ics route reads the same public lookup as /e/[slug], which never serves sample or tentative events. */}
          {canList && !event.isFixture && !event.dateTentative && (
            <a href={`/e/${event.slug}/calendar.ics`} download={`${event.slug}.ics`} className={buttonClass("secondary", "sm")}>
              <CalendarPlus className="size-4" aria-hidden />
              Add to calendar
            </a>
          )}
        </div>
        {event.description && <p className="mt-3 max-w-2xl px-1 text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{event.description}</p>}
      </div>

      {event.status === "cancelled" && (
        <Notice tone="error" className="mb-6" title="This event was cancelled">
          Listings for it are no longer available. If you bought a ticket from someone here, sort out any refund directly with them; ResTix can&apos;t recover payments.
        </Notice>
      )}
      {event.status === "postponed" && (
        <Notice tone="warning" className="mb-6" title="This event was postponed">
          Check the new date with the organisers before buying or selling. Listings stay up unless the seller takes them down.
        </Notice>
      )}

      <div className="mb-9 grid gap-4 empty:hidden sm:grid-cols-2 lg:grid-cols-3">
          {canList && event.iWant && <WantDetails eventId={event.id} quantity={want?.quantity ?? 1} maxPricePaise={want?.maxPricePaise ?? null} alertsOn={priv?.emailAlerts ?? false} mail={mailOn()} />}
          {canList && demand.people > 0 && <DemandPanel demand={demand} sellHref={`/sell?event=${event.slug}`} />}
          {canList && <EntryRuleCard rule={event.entryRule} note={event.entryNote} host={event.hostCollege ?? null} outsider={Boolean(event.hostCollege)} />}
          {event.ticketTypes.length > 0 && (
            <Panel className="p-5">
              <h2 className="font-semibold">Price check</h2>
              <p className="mt-1 text-[13px] text-muted">What it costs from the organisers, and what people ask here right now. Compare before you pay.</p>
              {event.ticketFormat && (() => {
                const Icon = FORMAT_ICON[event.ticketFormat];
                return (
                  <p className="mt-2 flex items-center gap-2 text-sm">
                    <Icon className="size-4 text-accent-strong" strokeWidth={1.75} aria-hidden />
                    {FORMAT_LABEL[event.ticketFormat]}
                  </p>
                );
              })()}
              <ul className="mt-3 divide-y divide-rule text-sm">
                {event.ticketTypes.map((t) => {
                  const p = prices.find((x) => x.ticketTypeId === t.id);
                  const face = t.faceValuePaise;
                  // Said in words, not only a colour: how far the usual ask is from the official price.
                  const times = face && p?.typicalPaise ? p.typicalPaise / face : null;
                  return (
                    <li key={t.id} className="py-3 first:pt-1 last:pb-0">
                      <p className="font-medium">{t.name}</p>
                      <dl className="mt-1.5 grid grid-cols-3 gap-2 text-[13px]">
                        <div><dt className="text-muted">Face value</dt><dd className="num font-semibold">{face !== null ? <NumberRoll rollIn text={formatPaise(face)} /> : "not known"}</dd></div>
                        <div><dt className="text-muted">Lowest here</dt><dd className="num font-semibold">{p?.lowestPaise != null ? <NumberRoll rollIn text={formatPaise(p.lowestPaise)} /> : "none up"}</dd></div>
                        <div><dt className="text-muted">{p && p.live > 1 ? `Usual (${p.live} up)` : "Usual"}</dt><dd className="num font-semibold">{p && p.live > 1 && p.typicalPaise != null ? <NumberRoll rollIn text={formatPaise(p.typicalPaise)} /> : "—"}</dd></div>
                      </dl>
                      {times !== null && times >= 1.2 && <p className="mt-1.5 text-[13px] font-medium text-price-steep">People here ask about {times >= 2 ? `${Math.round(times * 10) / 10}×` : `${Math.round((times - 1) * 100)}% over`} the face value.</p>}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
      </div>
        <section aria-labelledby="listings-heading">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="listings-heading" className="font-display text-[clamp(1.6rem,4vw,2.2rem)] leading-tight font-extrabold tracking-[-0.035em]">
              {total ? `${total} ${total === 1 ? "listing" : "listings"}, cheapest first` : "Listings"}
            </h2>
          </div>
          {items.length === 0 ? (
            <EmptyState title={canList ? "no one's selling yet" : "no listings"}>
              {canList ? "If you've got a spare, you'd be the first." : "Listings for this event aren't open on ResTix."}
            </EmptyState>
          ) : (
            <ul className="rise-list grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((l) => (
                <li key={l.id}>
                  <TicketCard
                    listing={l}
                    status={displayStatus(l)}
                    href={`/listings/${l.id}`}
                    showEvent={false}
                    save={l.sellerId === viewer.id ? undefined : <SaveButton listingId={l.id} saved={Boolean(l.saved)} />}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

    </>
  );
}
