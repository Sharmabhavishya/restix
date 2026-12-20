import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "@/components/ui/link";
import { ArrowRight, QrCode } from "lucide-react";
import { Handoff } from "@/components/handoff";
import { requireBrowser } from "@/server/auth/viewer";
import { displayStatus, myListings, soldTotal } from "@/server/listings";
import { FORMAT_LABEL, sellerCan, STATUS_LABEL, type ListingStatus, type TicketFormat } from "@/lib/listing-rules";
import { photosFor } from "@/lib/event-photos";
import { countdown, formatDate, formatDateTime, formatEventDateTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { bandStyle } from "@/lib/tint";
import { CollegeMark } from "@/components/college-mark";
import { EventPhoto } from "@/components/event-photo";
import { Glide } from "@/components/ui/glide";
import { NumberRoll } from "@/components/ui/number-roll";
import { Notice } from "@/components/ui/bits";
import { StallCode } from "@/components/stall-code";
import { StillHaveIt } from "@/components/still-have-it";
import { ButtonLink } from "@/components/ui/button";
import { LiveSwitch, PriceEdit, SoldHold } from "./listing-controls";

export const metadata: Metadata = { title: "My listings" };

/** The event is within two days and the seller hasn't said anything for one. */
function needsConfirm(startsAt: Date, last: Date): boolean {
  const now = Date.now();
  return startsAt.getTime() > now && startsAt.getTime() - now < 48 * 3600_000 && now - last.getTime() > 24 * 3600_000;
}

const GROUPS: { key: string; label: string; none: string; statuses: ListingStatus[] }[] = [
  { key: "live", label: "On sale", none: "nothing on sale", statuses: ["active", "paused"] },
  { key: "waiting", label: "Drafts", none: "no drafts", statuses: ["draft", "pending_review"] },
  { key: "closed", label: "Sold and done", none: "nothing sold yet", statuses: ["sold", "unavailable", "expired"] },
  { key: "problems", label: "Taken down", none: "nothing taken down", statuses: ["removed", "rejected"] },
];

type Mine = Awaited<ReturnType<typeof myListings>>[number] & { shown: ListingStatus };

export default async function SellingPage({ searchParams }: PageProps<"/selling">) {
  const sp = await searchParams;
  const viewer = await requireBrowser("/selling");
  const [rows, sold] = await Promise.all([myListings(viewer.id), soldTotal(viewer.id)]);
  const listings: Mine[] = rows.map((l) => ({ ...l, shown: displayStatus(l) }));
  const inGroup = (g: (typeof GROUPS)[number]) => listings.filter((l) => g.statuses.includes(l.shown));
  const tab = GROUPS.find((g) => g.key === sp.tab) ?? GROUPS.find((g) => inGroup(g).length > 0) ?? GROUPS[0];
  const shown = inGroup(tab);
  const waiting = listings.reduce((n, l) => n + l.openInquiries, 0);
  const live = listings.filter((l) => l.shown === "active");
  const worth = live.reduce((n, l) => n + l.askingPricePaise * l.quantity, 0);

  return (
    <Handoff><div>
      <header className="page-head mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h1 className="font-display text-[30px] leading-[1.05] font-extrabold tracking-[-0.035em] sm:text-[44px] sm:leading-[1]">My listings</h1>
        <div className="flex gap-2">
          {live.length > 0 && <StallCode sellerId={viewer.id} name={viewer.displayName} live={live.length}><QrCode className="size-4" aria-hidden /> My stall</StallCode>}
          <span className="max-md:hidden"><ButtonLink href="/sell">Sell a ticket</ButtonLink></span>
        </div>
      </header>
      {sp.deleted && <Notice tone="success" className="mb-5">Listing deleted.</Notice>}

      {listings.length === 0 ? <FirstOne /> : (
        <>
          {/* What it adds up to: real sums of the seller's own listings and finished handovers. */}
          <section aria-label="Your numbers, only you see them" className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <Sum big={formatPaise(worth)} small={live.length === 0 ? "on sale right now" : `on sale, ${live.length} ${live.length === 1 ? "listing" : "listings"}`} />
            <Sum big={formatPaise(sold.paise)} small={`handed over, ${sold.tickets} ${sold.tickets === 1 ? "ticket" : "tickets"}`} />
            <Link href="/inquiries?tab=received" className={`group col-span-2 flex items-center justify-between gap-4 rounded-[24px] p-5 transition-transform active:scale-[0.985] sm:col-span-1 ${waiting > 0 ? "bg-accent text-white" : "border border-border bg-surface"}`}>
              <span><span className="num block font-display text-[34px] leading-none font-extrabold tracking-[-0.04em]"><NumberRoll rollIn text={String(waiting)} /></span><span className={`mt-1.5 block text-[14px] ${waiting > 0 ? "text-white" : "text-muted"}`}>{waiting === 1 ? "person waiting" : "people waiting"}</span></span>
              <ArrowRight className="size-5 flex-none transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </Link>
          </section>

          <div className="-mx-4 mb-6 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            <Glide pill="rounded-full bg-primary" role="tablist" aria-label="Listing status" className="inline-flex gap-1 rounded-full bg-raised p-1">
              {GROUPS.filter((g) => inGroup(g).length > 0 || g.key === tab.key || g.key === "live").map((g) => (
                <Link key={g.key} role="tab" aria-selected={g.key === tab.key} href={`/selling?tab=${g.key}`} scroll={false} className={`flex h-11 flex-none items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors duration-300 ${g.key === tab.key ? "bg-primary text-on-primary" : "text-muted hover:text-ink"}`}>{g.label} <span className="num text-[12.5px] opacity-70">{inGroup(g).length}</span></Link>
              ))}
            </Glide>
          </div>

          {shown.length === 0 ? <p className="py-16 text-center font-display text-[26px] font-extrabold tracking-[-0.03em] text-muted">{tab.none}</p> : tab.key === "live" || tab.key === "waiting" ? (
            <ul className="rise-list flex flex-col gap-4">{shown.map((l) => <li key={l.id}><Big l={l} college={l.eventHostCollege ?? viewer.collegeShortName} /></li>)}</ul>
          ) : (
            <ul className="rise-list grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">{shown.map((l) => <li key={l.id}><Stub l={l} /></li>)}</ul>
          )}
        </>
      )}
    </div></Handoff>
  );
}

function Sum({ big, small }: { big: string; small: string }) {
  return (
    <div className="rounded-[24px] border border-border bg-surface p-5">
      <p className="num font-display text-[clamp(1.55rem,5vw,2.15rem)] leading-none font-extrabold tracking-[-0.045em]"><NumberRoll rollIn text={big} /></p>
      <p className="mt-2 text-[14px] text-muted">{small}</p>
    </div>
  );
}

/** A ticket still in play, with everything you'd want to do to it right there. */
function Big({ l, college }: { l: Mine; college: string }) {
  const active = l.shown === "active", paused = l.shown === "paused";
  return (
    <article aria-label={`${l.eventName}, ${l.ticketTypeName}`} style={bandStyle(l.eventId) as CSSProperties} data-off={!active} className="mine">
      <Link href={`/listings/${l.id}`} tabIndex={-1} aria-hidden className="mine-photo block"><EventPhoto id={l.eventId} category={l.eventCategory} picked={l.eventPhoto} cover={l.eventCoverVersion} sizes="(min-width: 768px) 480px, 100vw" /></Link>
      <div className="relative -mt-6 flex min-w-0 flex-col gap-5 p-4 pt-0 sm:p-6 sm:pt-0 md:mt-0 md:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="flex min-w-0 flex-1 basis-56 items-start gap-3.5">
            <div className="min-w-0">
              <Link href={`/listings/${l.id}`} className="font-display text-[clamp(1.6rem,3.6vw,2.3rem)] leading-[0.98] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] hover:underline">{l.eventName}</Link>
              <p className="mt-2 text-[14.5px] text-[var(--band-ink)]">{l.eventDateTentative ? formatEventDateTime(l.eventStartsAt, true) : `${formatDate(l.eventStartsAt)} · ${countdown(l.eventStartsAt)}`}<br />{l.ticketTypeName} · {FORMAT_LABEL[l.format as TicketFormat]}</p>
            </div>
            <CollegeMark shortName={college} className="mt-0.5 h-11" />
          </div>
          <PriceEdit listingId={l.id} version={l.version} pricePaise={l.askingPricePaise} quantity={l.quantity} canEdit={sellerCan("edit", l.shown)} />
        </div>
        {active && !l.eventDateTentative && needsConfirm(l.eventStartsAt, l.confirmedAt ?? l.publishedAt ?? l.createdAt) && <StillHaveIt listingId={l.id} version={l.version} />}
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-3 border-t-2 border-dotted border-[color-mix(in_oklab,var(--band-ink)_35%,transparent)] pt-4">
          {(active || paused) ? <LiveSwitch listingId={l.id} version={l.version} live={active} /> : <span className="text-[14px] font-semibold text-[var(--band-ink)]">{l.shown === "draft" ? "Draft, only you see it" : "A moderator is checking it"}</span>}
          {(active || paused) && <span className="text-[13px] text-[var(--band-ink)] max-sm:order-last max-sm:w-full">comes down {formatDateTime(l.expiresAt)}</span>}
          <span className="ml-auto flex items-center gap-2">
            {(active || paused) && <SoldHold listingId={l.id} version={l.version} />}
            {l.openInquiries > 0 && <Link href="/inquiries?tab=received" className="inline-flex h-11 items-center rounded-full bg-accent px-5 text-[14px] font-semibold text-white transition-transform active:scale-95">{l.openInquiries} {l.openInquiries === 1 ? "wants it" : "want it"}</Link>}
            {l.shown === "draft" && <ButtonLink href={`/listings/${l.id}#manage`} variant="buy" className="rounded-full! px-5!">Finish it</ButtonLink>}
          </span>
        </div>
      </div>
    </article>
  );
}

/** A ticket that's over: small, quiet, and a way to list the next one. */
function Stub({ l }: { l: Mine }) {
  return (
    <div className="flex items-center gap-3.5 rounded-[22px] border border-border bg-surface p-3">
      <Link href={`/listings/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3.5">
        <span aria-hidden className={`relative size-16 flex-none overflow-hidden rounded-[16px] bg-raised ${l.shown === "sold" ? "" : "opacity-60 grayscale"}`}><EventPhoto id={l.eventId} category={l.eventCategory} picked={l.eventPhoto} cover={l.eventCoverVersion} sizes="64px" /></span>
        <span className="min-w-0">
          <span className="block truncate text-[15.5px] font-semibold">{l.eventName}</span>
          <span className="block truncate text-[13px] text-muted">{l.ticketTypeName} · {formatPaise(l.askingPricePaise)}</span>
          <span className={`block text-[13px] font-semibold ${l.shown === "sold" ? "text-positive" : "text-muted"}`}>{STATUS_LABEL[l.shown]}</span>
        </span>
      </Link>
      {l.shown !== "removed" && l.shown !== "rejected" && l.eventStartsAt > new Date() && <Link href={`/sell?from=${l.id}`} className="inline-flex h-11 flex-none items-center rounded-full bg-raised px-4 text-[13.5px] font-semibold hover:bg-active">Again</Link>}
    </div>
  );
}

/** No listings yet: one large way in. */
function FirstOne() {
  return (
    <Link href="/sell" className="group relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[28px] p-6 text-white sm:aspect-[21/9] sm:min-h-0 sm:p-10">
      <Image src={photosFor("fest")[0]} alt="" fill placeholder="blur" sizes="(min-width: 1180px) 1120px, 100vw" className="-z-20 object-cover transition-transform duration-[1200ms] ease-[var(--ease-glide)] motion-safe:group-hover:scale-[1.03]" />
      <span aria-hidden className="poster-shade" />
      <span className="font-display text-[clamp(2.4rem,7vw,4.75rem)] leading-[0.9] font-extrabold tracking-[-0.045em]">got one<br />you can&apos;t use?</span>
      <span className="mt-4 inline-flex h-14 items-center gap-2 self-start rounded-[18px] border border-control bg-surface px-6 text-[16px] font-semibold text-ink transition-colors group-hover:bg-raised">List it in a minute <ArrowRight className="size-4" aria-hidden /></span>
    </Link>
  );
}
