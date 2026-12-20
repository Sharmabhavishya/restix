import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { requireBrowser, writeBlockReason } from "@/server/auth/viewer";
import { listableEvents, otherColleges } from "@/server/events";
import { mySuggestions } from "@/server/event-admin";
import { getListing } from "@/server/listings";
import { eventCloseTime } from "@/lib/listing-rules";
import { ListingForm, type FormEvent } from "../listings/listing-form";
import Link from "@/components/ui/link";
import { EmptyState, Notice, Pill } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { SuggestForm } from "../events/suggest-form";

export const metadata: Metadata = { title: "Sell a ticket" };

export default async function SellPage({ searchParams }: PageProps<"/sell">) {
  const sp = await searchParams;
  const viewer = await requireBrowser("/sell");
  const blocked = writeBlockReason(viewer);
  const [events, colleges, suggestions] = await Promise.all([listableEvents(viewer.id), otherColleges(viewer.id), mySuggestions(viewer.id)]);
  const formEvents: FormEvent[] = events.map((e) => ({
    id: e.id,
    startsAt: e.startsAt.toISOString(),
    endsAt: e.endsAt?.toISOString() ?? null,
    closesAt: eventCloseTime(e).toISOString(),
    dateTentative: e.dateTentative,
    status: e.status,
    transferPolicy: e.transferPolicy,
    policySource: e.policySource,
    isFixture: e.isFixture,
    ticketTypes: e.ticketTypes,
    ticketFormat: e.ticketFormat,
    wants: e.wantCount ?? 0,
    buyerColleges: e.buyerColleges,
    name: e.name,
    college: e.hostCollege ?? viewer.collegeShortName,
    category: e.category,
    photo: e.photo,
    cover: e.coverVersion,
  }));
  const preselect = typeof sp.event === "string" ? events.find((e) => e.slug === sp.event)?.id : undefined;
  // "List it again" / "List another like this": the form starts from one of the seller's own listings.
  const from = typeof sp.from === "string" && /^[0-9a-f-]{36}$/i.test(sp.from) ? await getListing(viewer.id, sp.from) : null;
  const copy = from && from.sellerId === viewer.id && events.some((e) => e.id === from.eventId)
    ? {
        eventId: from.eventId, ticketTypeId: from.ticketTypeId, format: from.format, quantity: from.quantity,
        askingPricePaise: from.askingPricePaise, originalPricePaise: from.originalPricePaise, priceNegotiable: from.priceNegotiable,
        handoverMethod: from.handoverMethod, meetupArea: from.meetupArea, handoverNotes: from.handoverNotes, sellerNotes: from.sellerNotes,
        bulkMinQuantity: from.bulkMinQuantity, bulkPricePaise: from.bulkPricePaise, buyerCollegeIds: from.buyerCollegeIds,
      }
    : null;

  const recentSuggestions = suggestions.length > 0 && (
    <section aria-label="Your event requests" className="mt-8 rounded-[20px] border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Fests you suggested</h2>
        <Link href="/events?suggest=1#suggest" className="inline-flex min-h-11 items-center text-[13.5px] font-semibold text-accent-strong underline-offset-4 hover:underline">
          Don&apos;t see your fest? Suggest it
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-rule">
        {suggestions.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[14px]">
            <div className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name}</span>
              {s.moderatorNote && s.status !== "added" && <span className="block text-[12.5px] text-muted">{s.moderatorNote}</span>}
            </div>
            {s.status === "added" && s.eventSlug ? (
              <Link
                href={`/sell?event=${s.eventSlug}`}
                className="inline-flex min-h-11 items-center rounded-full bg-positive-soft px-3.5 text-xs font-semibold text-positive-ink hover:underline"
              >
                Live — Sell now
              </Link>
            ) : s.status === "added" ? (
              <Pill tone="positive">Live</Pill>
            ) : s.status === "declined" ? (
              <Pill tone="neutral">Not added</Pill>
            ) : (
              <Pill tone="warning">Pending</Pill>
            )}
          </li>
        ))}
      </ul>
    </section>
  );

  const addOne = (
    <details id="add-event" className="group mt-6 scroll-mt-20 rounded-[26px] border border-border bg-surface" open={events.length === 0 || sp.add === "1" || undefined}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-7 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">Can&apos;t find your event?</span>
          <span className="block text-[15px] text-muted">Add it here or on Events. It goes up once an admin has checked it.</span>
        </span>
        <ChevronDown aria-hidden className="size-5 flex-none text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="border-t border-border p-5 sm:p-7">
        {viewer.role ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-[15px] text-muted">You&apos;re an admin, so you can put it up straight away.</p>
            <ButtonLink href="/admin/events/new" variant="dark">Add it now</ButtonLink>
          </div>
        ) : <SuggestForm ownCollege={viewer.collegeShortName} colleges={colleges} />}
      </div>
    </details>
  );

  return (
    <>
      <h1 className="sr-only">Sell a ticket</h1>
      {blocked ? <Notice tone="warning" title="You can't list right now">{blocked}</Notice>
        : events.length === 0 ? (
          <EmptyState
            title="no events up yet"
            action={<ButtonLink href="/events?suggest=1#suggest" variant="primary">Don&apos;t see your fest? Suggest it</ButtonLink>}
          >
            Suggest yours on Events or below. Once an admin approves it, you can list your ticket.
          </EmptyState>
        )
        : <ListingForm key={preselect ?? (from ? `from-${from.id}` : "new")} events={formEvents} defaults={copy ?? { eventId: preselect }} />}
      {!blocked && recentSuggestions}
      {!blocked && addOne}
      <p className="mt-8 text-center text-[13px] text-muted">Never post a photo of a QR code, booking ID or receipt: anyone who sees it could use it. <Link href="/safety" className="underline underline-offset-4">Staying safe</Link></p>
    </>
  );
}
