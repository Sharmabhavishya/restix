"use client";

import Link from "@/components/ui/link";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Hand, Search, X } from "lucide-react";
import { CollegeMark } from "@/components/college-mark";
import { EventPhoto } from "@/components/event-photo";
import { Lift } from "@/components/lift";
import { EventWords, PileTickets, type PileTicket } from "@/components/stack-grid";
import { Glide } from "@/components/ui/glide";
import { WantButton } from "@/components/want-button";
import { matchesSearch } from "@/lib/event-search";
import { countdown, daysUntil, eventDateBlock, formatEventDateRange, formatMonthYear, formatTime, TIME_ZONE } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { playTap } from "@/lib/sound";
import { bandStyle } from "@/lib/tint";
import { isStalePage } from "@/lib/stale-page";
import { eventTickets } from "./actions";

export interface BoardEvent {
  id: string; slug: string; name: string; category: string; college: string; venue: string | null; startsAt: Date; endsAt?: Date | null; dateTentative?: boolean; status: string; isFixture: boolean;
  tickets: number; listings: number; fromPaise: number | null; photo: number | null; cover: number | null; wants: number; iWant: boolean;
}

const KINDS: [string, string][] = [["fest", "Fests"], ["concert", "Concerts"], ["party", "Parties"], ["prom", "Proms"], ["workshop", "Tech"], ["sports", "Sports"], ["other", "Other"]];
const MONTH = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, month: "long" });

type Loaded = { items: PileTicket[]; total: number };
// Tickets already fetched this visit, so a second look is instant.
const cache = new Map<string, Promise<Loaded | null>>();
const load = (slug: string) => {
  let p = cache.get(slug);
  if (!p) {
    // Nothing typed can be lost here, so an outdated tab simply loads itself again.
    p = eventTickets(slug).catch((e) => { if (isStalePage(e)) window.location.reload(); return null; });
    cache.set(slug, p);
    void p.then((r) => { if (!r) cache.delete(slug); });
    window.setTimeout(() => cache.delete(slug), 60_000); // prices move: look again after a minute
  }
  return p;
};
let lastOpen: string | null = null;

/**
 * What's on, as a wall of posters: the soonest one large, the rest by month. Search and the kinds
 * answer as you type. A tapped poster lifts and grows into the event with its cheapest tickets, the
 * same move as the ticket piles.
 */
export function EventBoard({ events, start = "" }: { events: BoardEvent[]; start?: string }) {
  const [q, setQ] = useState(start);
  const [kind, setKind] = useState("all");
  const [open, setOpen] = useState<string | null>(() => (typeof window !== "undefined" && events.some((e) => e.id === lastOpen) ? lastOpen : null));
  const wall = useRef<HTMLDivElement>(null);
  const kinds = KINDS.filter(([k]) => events.some((e) => e.category === k));
  const shown = useMemo(() => events.filter((e) => (kind === "all" || e.category === kind) && matchesSearch({ ...e, venue: `${e.venue ?? ""} ${e.college}` }, q.trim())), [events, kind, q]);
  const [first, ...rest] = shown;
  const groups = useMemo(() => {
    const out: { title: string; events: BoardEvent[] }[] = [];
    for (const e of rest) {
      const title = e.status === "cancelled" ? "cancelled" : !e.dateTentative && daysUntil(e.startsAt) <= 7 ? "this week" : MONTH.format(e.startsAt).toLowerCase();
      if (out.at(-1)?.title === title) out.at(-1)!.events.push(e); else out.push({ title, events: [e] });
    }
    return out;
  }, [rest]);
  const pick = (id: string | null) => { lastOpen = id; setOpen(id); };
  const current = events.find((e) => e.id === open);

  return (
    <div ref={wall}>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-[22rem] lg:flex-none">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" placeholder="Fest, college or venue" autoComplete="off" enterKeyHint="search"
            className="h-13 w-full rounded-full border border-border bg-surface pr-12 pl-12 text-[16px] transition-[border-color,box-shadow] placeholder:text-placeholder hover:border-control-hover focus:border-accent focus:ring-4 focus:ring-accent-track focus:outline-none [&::-webkit-search-cancel-button]:hidden" />
          {q && <button type="button" onClick={() => setQ("")} className="absolute top-1/2 right-1.5 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink"><X className="size-4" aria-hidden /><span className="sr-only">Clear search</span></button>}
        </label>
        {kinds.length > 1 && (
          <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            <Glide pill="rounded-full bg-primary" role="radiogroup" aria-label="Kind of event" className="inline-flex gap-1 rounded-full bg-raised p-1">
              {([["all", "All"], ...kinds] as [string, string][]).map(([k, label]) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { playTap(); setKind(k); }} className={`h-11 flex-none rounded-full px-4 text-[14px] font-semibold transition-colors duration-300 ${kind === k ? "text-on-primary" : "text-muted hover:text-ink"}`}>{label}</button>
              ))}
            </Glide>
          </div>
        )}
      </div>
      <p role="status" className="sr-only">{shown.length} {shown.length === 1 ? "event" : "events"}</p>

      {!first ? (
        <p className="py-16 text-center text-[17px] text-muted">Nothing matches{q.trim() ? <> “{q.trim()}”</> : ""}. <a href="#suggest" className="font-semibold text-accent-strong underline underline-offset-4">Add it?</a></p>
      ) : (
        <>
          <Poster e={first} big onOpen={() => pick(first.id)} />
          {groups.map((g) => (
            <section key={g.title} aria-label={g.title} className="mt-10 [contain-intrinsic-size:auto_60rem] [content-visibility:auto]">
              <h2 className="mb-4 font-display text-[clamp(1.6rem,4vw,2.4rem)] leading-none font-extrabold tracking-[-0.04em]">{g.title}</h2>
              <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {g.events.map((e) => <li key={e.id} className="min-w-0"><Poster e={e} onOpen={() => pick(e.id)} /></li>)}
              </ul>
            </section>
          ))}
        </>
      )}

      {current && (
        <Lift key={current.id} label={current.name} style={bandStyle(current.id) as CSSProperties} onClosed={() => pick(null)}
          tile={() => wall.current?.querySelector<HTMLElement>(`[data-event="${CSS.escape(current.id)}"] [data-front]`) ?? null}
          photo={<EventPhoto id={current.id} category={current.category} picked={current.photo} cover={current.cover} sizes="(min-width: 1180px) 1120px, 100vw" />}
          words={<EventWords name={current.name} startsAt={current.startsAt} endsAt={current.endsAt} dateTentative={current.dateTentative} college={current.college} line={`${current.venue ? `${current.venue} · ` : ""}${current.dateTentative ? `Expected · ${formatMonthYear(current.startsAt)} (dates TBA)` : `${formatEventDateRange(current.startsAt, current.endsAt, current.dateTentative)} · ${formatTime(current.startsAt)} · ${countdown(current.startsAt)}`}`} />}>
          <Inside e={current} />
        </Lift>
      )}
    </div>
  );
}

/** One event as a poster. The whole of it is the button. */
function Poster({ e, big = false, onOpen }: { e: BoardEvent; big?: boolean; onOpen: () => void }) {
  const db = eventDateBlock(e.startsAt, e.endsAt, e.dateTentative);
  const rangeText = formatEventDateRange(e.startsAt, e.endsAt, e.dateTentative);
  const soon = !e.dateTentative && daysUntil(e.startsAt) <= 7;
  const warm = () => void load(e.slug);
  return (
    <div data-event={e.id} className="relative h-full">
      <div data-front className={`poster ${big ? "aspect-[4/5] sm:aspect-[21/9]" : "aspect-[3/4]"}`}>
        <span aria-hidden className="absolute inset-0 -z-20"><EventPhoto id={e.id} category={e.category} picked={e.photo} cover={e.cover} priority={big} sizes={big ? "(min-width: 1180px) 1120px, 100vw" : "(min-width: 1280px) 280px, (min-width: 768px) 33vw, 50vw"} className="poster-img" /></span>
        <span aria-hidden className="poster-shade" />
        <span className="flex items-start justify-between gap-2">
          <span aria-hidden className={`flex flex-col items-center justify-center rounded-[14px] bg-surface/95 leading-none text-ink ${big ? "px-4 py-3" : "px-2.5 py-2"}`}>
            <span className={`num font-display font-extrabold tracking-[-0.04em] ${e.dateTentative || db.multi ? (big ? "text-[22px]" : "text-[15px]") : (big ? "text-[34px]" : "text-[22px]")}`}>{db.top}</span>
            <span className={`mt-0.5 font-bold ${big ? "text-[13px]" : "text-[11px]"}`}>{db.mid}</span>
          </span>
          <CollegeMark shortName={e.college} onPhoto className={big ? "h-12 sm:h-16" : "h-9 sm:h-11"} />
        </span>
        <span className="block">
          {(soon || e.dateTentative || e.status === "cancelled" || e.status === "postponed") && <span className={`mb-2 inline-flex h-6 items-center rounded-full px-2.5 text-[12px] font-bold ${e.status === "cancelled" ? "bg-[#c4242a] text-white" : e.status === "postponed" ? "bg-[#b45309] text-white" : e.dateTentative ? "bg-surface/90 text-ink" : "bg-sticker text-sticker-ink"}`}>{e.status !== "scheduled" ? e.status : e.dateTentative ? "Dates TBA" : countdown(e.startsAt)}</span>}
          <span className={`block font-display font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] ${big ? "text-[clamp(2.4rem,7vw,5rem)] leading-[0.9]" : "line-clamp-3 text-[clamp(1.25rem,2.3vw,1.75rem)] leading-[0.98]"}`}>{e.name}</span>
          <span className={`mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-white/90 ${big ? "text-[15px]" : "text-[12.5px] sm:text-[13.5px]"}`}>
            <span className="sr-only">{rangeText}, {e.college}. </span>
            {e.tickets > 0 ? <span>{e.tickets} {e.tickets === 1 ? "ticket" : "tickets"} from <b className="num text-white">{formatPaise(e.fromPaise!)}</b></span> : <span>No tickets yet</span>}
            {e.wants > 0 && <span className="inline-flex items-center gap-1 text-sticker"><Hand className="size-3.5" aria-hidden /><span className="num">{e.wants}</span><span className="sr-only"> looking</span></span>}
            {e.isFixture && <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px]">sample</span>}
          </span>
        </span>
      </div>
      <button type="button" data-open aria-haspopup="dialog" onPointerEnter={warm} onPointerDown={warm} onFocus={warm} onClick={() => { playTap(); onOpen(); }} className="absolute inset-0 z-[1] rounded-[24px] focus-visible:outline-offset-4"><span className="sr-only">Open {e.name}</span></button>
    </div>
  );
}

/** What's inside an event: the two things to do, then its cheapest tickets. */
function Inside({ e }: { e: BoardEvent }) {
  const [got, setGot] = useState<Loaded | null | "waiting">("waiting");
  const asked = useRef(false);
  // Starts here if the poster was opened without hovering (a keyboard, a fast tap).
  const start = (el: HTMLDivElement | null) => { if (el && !asked.current) { asked.current = true; void load(e.slug).then(setGot); } };
  const live = e.status !== "cancelled";
  return (
    <div ref={start}>
      <div className="mb-5 flex flex-wrap items-center gap-2 px-1">
        {live && <Link href={`/sell?event=${e.slug}`} className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-[14px] font-semibold text-on-primary transition-transform active:scale-95">Sell yours</Link>}
        {live && <WantButton eventId={e.id} wanted={e.iWant} count={e.wants} plain />}
        <Link href={`/events/${e.slug}`} className="inline-flex h-11 items-center rounded-full px-4 text-[14px] font-semibold text-[var(--band-ink)] underline-offset-4 hover:underline">Everything about it</Link>
      </div>
      {got === "waiting" ? (
        <div aria-busy="true" className="grid gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          <span className="sr-only">Loading tickets…</span>
          {Array.from({ length: Math.min(6, Math.max(1, e.listings)) }, (_, i) => <span key={i} aria-hidden className="skeleton block h-48 rounded-[20px] bg-[var(--band)]!" />)}
        </div>
      ) : got === null ? (
        <p className="rounded-[20px] bg-[var(--band)] p-6 text-[15px]">The tickets didn&apos;t load. <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { setGot("waiting"); void load(e.slug).then(setGot); }}>Try again</button></p>
      ) : got.items.length === 0 ? (
        <div className="rounded-[24px] bg-[var(--band)] px-6 py-10 text-center"><p className="font-display text-[26px] leading-none font-extrabold tracking-[-0.03em]">no one&apos;s selling yet</p><p className="mt-2 text-[15px] text-[var(--band-ink)]">Got a spare? You&apos;d be the first. Want one? Tap “I want a ticket”.</p></div>
      ) : (
        <div className="lift-tickets"><PileTickets p={{ eventSlug: e.slug, total: got.total, items: got.items }} /></div>
      )}
    </div>
  );
}
