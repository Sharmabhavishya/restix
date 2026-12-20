"use client";

import Link from "@/components/ui/link";
import { useRef, useState, type CSSProperties } from "react";
import { ArrowUpRight, Clock, Layers, Sparkles } from "lucide-react";
import { countdown, daysUntil, eventDateBlock, formatEventDateRange, formatMonthYear, formatTime } from "@/lib/format";
import { dealFor } from "@/lib/deal";
import type { ListingStatus } from "@/lib/listing-rules";
import { formatPaise } from "@/lib/money";
import { playTap } from "@/lib/sound";
import { bandStyle } from "@/lib/tint";
import { CollegeMark } from "./college-mark";
import { EventPhoto } from "./event-photo";
import { Lift, LiftTop } from "./lift";
import { FixtureTag } from "./listing-bits";
import { SaveButton } from "./save-button";
import { dateParts, TicketCard, type TicketData } from "./ticket-card";

/** A ticket as plain data: much lighter to send than nine drawn tickets nobody has opened yet. */
export interface PileTicket extends TicketData { status: ListingStatus; saved: boolean; mine: boolean }
export interface PileData {
  eventId: string; eventSlug: string; college: string; venue: string | null;
  /** Every listing that matches, even beyond the ones here. */
  total: number; tickets: number; fromPaise: number; items: PileTicket[];
}

// Which pile was open on which search, so Back from a ticket finds it still open. Memory only: a
// full page load starts closed, which is also what the server renders.
const remembered = new Map<string, string | null>();

/**
 * The ticket list with one tile per event. A tapped pile lifts and grows into its tickets (lift.tsx).
 * When a search finds a single event there is nothing to tidy away, so its tickets are simply laid out.
 */
export function StackGrid({ piles, searchKey }: { piles: PileData[]; searchKey: string }) {
  const [open, setOpen] = useState<string | null>(() => (typeof window !== "undefined" ? remembered.get(searchKey) ?? null : null));
  const grid = useRef<HTMLUListElement>(null);
  if (piles.length === 1 && piles[0].total > 1) {
    const p = piles[0], l = p.items[0];
    return (
      <section aria-label={labelOf(p)} style={bandStyle(p.eventId) as CSSProperties} className="lift-flat">
        <LiftTop words={<PileWords p={p} />} photo={<EventPhoto id={l.eventId} category={l.eventCategory} picked={l.eventPhoto} cover={l.eventCoverVersion} sizes="(min-width: 1180px) 1120px, 100vw" />} />
        <div className="lift-body"><PileTickets p={p} /></div>
      </section>
    );
  }
  const set = (id: string | null) => { remembered.set(searchKey, id); setOpen(id); };
  const pile = piles.find((p) => p.eventId === open && p.total > 1);
  return (
    <>
      <ul ref={grid} className="rise-list grid gap-x-5 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
        {piles.map((p) => (
          <li key={p.eventId} data-cell={p.eventId} className="relative min-w-0">
            {p.total === 1 ? <Ticket t={p.items[0]} college={p.college} showEvent /> : (
              <div style={bandStyle(p.eventId) as CSSProperties} className="stk relative h-full">
                <span aria-hidden className="stk-sheet stk-b" /><span aria-hidden className="stk-sheet stk-a" />
                <div data-front className="relative h-full"><PileFace p={p} /></div>
                <button type="button" data-open aria-haspopup="dialog" onClick={() => { playTap(); set(p.eventId); }} className="absolute inset-x-0 top-0 bottom-[18px] z-[1] touch-manipulation rounded-[20px] focus-visible:outline-offset-4"><span className="sr-only">{labelOf(p)}</span></button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {pile && (
        <Lift key={pile.eventId} label={labelOf(pile)} style={bandStyle(pile.eventId) as CSSProperties} onClosed={() => set(null)}
          tile={() => grid.current?.querySelector<HTMLElement>(`[data-cell="${CSS.escape(pile.eventId)}"] [data-front]`) ?? null}
          words={<PileWords p={pile} />}
          photo={<EventPhoto id={pile.eventId} category={pile.items[0].eventCategory} picked={pile.items[0].eventPhoto} cover={pile.items[0].eventCoverVersion} sizes="(min-width: 1180px) 1120px, 100vw" />}>
          <PileTickets p={pile} />
        </Lift>
      )}
    </>
  );
}

const labelOf = (p: PileData) => `${p.items[0].eventName}: show ${p.total} listings, from ${formatPaise(p.fromPaise)}`;

function Ticket({ t, college, showEvent }: { t: PileTicket; college?: string; showEvent: boolean }) {
  return <TicketCard listing={showEvent ? { ...t, college } : t} status={t.status} href={`/listings/${t.id}`} showEvent={showEvent} save={t.mine ? undefined : <SaveButton listingId={t.id} saved={t.saved} />} />;
}

/** The tickets of one event, in a grid, with the way to its own page. */
export function PileTickets({ p }: { p: Pick<PileData, "eventSlug" | "total" | "items"> }) {
  return (
    <>
      <ul className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        {p.items.map((t) => <li key={t.id} className="relative min-w-0"><Ticket t={t} showEvent={false} /></li>)}
      </ul>
      <p className="mt-4 text-right">
        <Link href={`/events/${p.eventSlug}`} className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-[var(--band-ink)] underline-offset-4 hover:underline">
          {p.total > p.items.length ? `See all ${p.total} on the event page` : "Event page"} <ArrowUpRight className="size-4" aria-hidden />
        </Link>
      </p>
    </>
  );
}

function PileWords({ p }: { p: PileData }) {
  const l = p.items[0];
  const when = l.eventDateTentative ? `Expected · ${formatMonthYear(l.eventStartsAt)} (dates TBA)` : formatTime(l.eventStartsAt);
  return <EventWords name={l.eventName} startsAt={l.eventStartsAt} dateTentative={l.eventDateTentative} college={p.college} line={`${p.venue ? `${p.venue} · ` : ""}${when} · ${p.total} listings from ${formatPaise(p.fromPaise)}`} />;
}

/** Date, name and college over an event's photo. */
export function EventWords({ name, startsAt, endsAt = null, dateTentative = false, college, line, children }: { name: string; startsAt: Date; endsAt?: Date | null; dateTentative?: boolean; college: string; line: string; children?: React.ReactNode }) {
  const db = eventDateBlock(startsAt, endsAt, dateTentative);
  return (
    <div className="flex w-full items-center gap-4">
      <span aria-hidden className="tix-date">
        <span className={`tix-date-day num ${dateTentative || db.multi ? "text-[1rem]! tracking-normal" : ""}`}>{db.top}</span>
        <span className="tix-date-month">{db.mid}</span>
        <span className="tix-date-week">{db.sub}</span>
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-4">
          <h3 className="min-w-0 font-display text-[clamp(1.6rem,4.4vw,2.9rem)] leading-[0.98] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere]">{name}</h3>
          <CollegeMark shortName={college} className="h-10 sm:h-14" />
        </div>
        <p className="mt-1.5 text-[14px] text-[var(--band-ink)]"><span className="sr-only">{formatEventDateRange(startsAt, endsAt, dateTentative)}. </span>{line}</p>
        {children}
      </div>
    </div>
  );
}

/** The closed pile: the night, the name, whose campus it is, and what it starts from. */
function PileFace({ p }: { p: PileData }) {
  const l = p.items[0];
  const [weekday, day, month] = dateParts(l.eventStartsAt);
  const until = l.eventDateTentative ? null : countdown(l.eventStartsAt);
  const soon = until && until !== "happening now" && daysUntil(l.eventStartsAt) <= 7 ? until : null;
  const deals = p.items.filter((x) => dealFor({ ...x, faceValuePaise: x.faceValuePaise ?? null })?.alert).length;
  return (
    <div className="tix tix-pic">
      <span aria-hidden className="tix-photo"><EventPhoto id={l.eventId} category={l.eventCategory} picked={l.eventPhoto} cover={l.eventCoverVersion} sizes="(min-width: 1280px) 360px, (min-width: 640px) 50vw, 100vw" /></span>
      <span className="absolute top-3 right-3 z-[1] inline-flex h-8 items-center gap-1.5 rounded-full bg-black/60 px-2.5 text-[13px] font-semibold text-white"><Layers className="size-3.5" aria-hidden /><span className="num">{p.total}</span><span className="sr-only"> listings</span></span>
      <div className="tix-body">
        <span className="tix-date" aria-hidden>
          <span className={`tix-date-day num ${l.eventDateTentative ? "text-[1rem]! tracking-normal" : ""}`}>{l.eventDateTentative ? "TBA" : day}</span>
          <span className="tix-date-month">{month}</span>
          <span className="tix-date-week">{l.eventDateTentative ? "Expected" : weekday}</span>
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="line-clamp-2 font-display text-[21px] leading-[1.08] font-extrabold tracking-[-0.03em] [overflow-wrap:anywhere] text-ink">{l.eventName}</p>
          <p className="flex min-w-0 flex-wrap gap-1.5">
            {soon && <span className="tk-chip tix-soon"><Clock className="size-3" aria-hidden />{soon}</span>}
            {l.eventDateTentative && <span className="tk-chip">Dates TBA</span>}
            {l.eventIsFixture && <FixtureTag />}
          </p>
        </div>
        <CollegeMark shortName={p.college} className="h-12 self-center" />
      </div>
      <div className="tix-stub">
        <span className="text-[14px] font-semibold text-ink">{p.tickets} tickets<span className={`mt-0.5 flex items-center gap-1 text-[12.5px] font-medium ${deals > 0 ? "text-price-low" : "text-[var(--band-ink)]"}`}>{deals > 0 ? <><Sparkles className="size-3" aria-hidden />{deals} good {deals === 1 ? "deal" : "deals"}</> : `${p.total} listings`}</span></span>
        <span className="flex flex-col items-end"><span className="text-[12px] text-[var(--band-ink)]">from</span><span className="tix-price num text-ink">{formatPaise(p.fromPaise)}</span></span>
      </div>
    </div>
  );
}
