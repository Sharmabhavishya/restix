import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { requireBrowser, writeBlockReason } from "@/server/auth/viewer";
import { listableEvents, otherColleges } from "@/server/events";
import { getListing } from "@/server/listings";
import { eventCloseTime } from "@/lib/listing-rules";
import { ListingForm, type FormEvent } from "../listings/listing-form";
import Link from "@/components/ui/link";
import { EmptyState, Notice } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { SuggestForm } from "../events/suggest-form";

export const metadata: Metadata = { title: "Sell a ticket" };

export default async function SellPage({ searchParams }: PageProps<"/sell">) {
  const sp = await searchParams;
  const viewer = await requireBrowser("/sell");
  const blocked = writeBlockReason(viewer);
  const [events, colleges] = await Promise.all([listableEvents(viewer.id), otherColleges(viewer.id)]);
  const formEvents: FormEvent[] = events.map((e) => ({
    id: e.id,
    startsAt: e.startsAt.toISOString(),
    closesAt: eventCloseTime(e).toISOString(),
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

  const addOne = (
    <details id="add-event" className="group mt-12 scroll-mt-20 rounded-[26px] border border-border bg-surface" open={events.length === 0 || sp.add === "1" || undefined}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:p-7 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">Can&apos;t find your event?</span>
          <span className="block text-[15px] text-muted">Add it. It goes up once an admin has checked it.</span>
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
        : events.length === 0 ? <EmptyState title="no events up yet">Add yours below. Once an admin approves it, you can list your ticket.</EmptyState>
        : <ListingForm events={formEvents} defaults={copy ?? { eventId: preselect }} />}
      {!blocked && addOne}
      <p className="mt-8 text-center text-[13px] text-muted">Never post a photo of a QR code, booking ID or receipt: anyone who sees it could use it. <Link href="/safety" className="underline underline-offset-4">Staying safe</Link></p>
    </>
  );
}
