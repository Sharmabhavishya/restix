import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { ArrowUpDown, ChevronDown, Flame, Heart, SlidersHorizontal } from "lucide-react";
import { closestName } from "@/lib/did-you-mean";
import { requireBrowser } from "@/server/auth/viewer";
import { browseListings, SORTS } from "@/server/listings";
import { activeFilterCount, parseFilters, withParams, type RawParams } from "@/lib/search-params";
import { FORMAT_LABEL, FORMATS } from "@/lib/listing-rules";
import { paiseToInput } from "@/lib/money";
import { firstName, toLocalInput } from "@/lib/format";
import { EVENT_CATEGORIES } from "@/server/event-admin";
import { EmptyState, PageTitle } from "@/components/ui/bits";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { TrackView } from "@/components/track";
import { DayFilter } from "@/components/day-filter";
import { WantButton } from "@/components/want-button";
import { EventPoster } from "@/components/event-poster";
import { listUpcomingEvents } from "@/server/events";
import { StackGrid } from "@/components/stack-grid";
import { toPileTicket } from "@/server/pile";
import { Handoff } from "@/components/handoff";
import { Menu } from "@/components/ui/menu";
import { SearchExpand } from "@/components/ui/search-expand";

export const metadata: Metadata = { title: "Find tickets" };

/**
 * Browsing, kept calm: one search box, a single row of quick filters, everything else folded
 * into "Filters", and the tickets in one roomy column.
 */
export default async function TicketsPage({ searchParams }: PageProps<"/tickets">) {
  const sp = (await searchParams) as RawParams;
  const viewer = await requireBrowser(`/tickets${withParams(sp, {})}`);
  const f = parseFilters(sp);
  // One transaction for the page (it used to be three).
  // Tickets for one event share a tile, so the page shows events, not the same event six times.
  const { counts, options: events, ...result } = await browseListings(viewer.id, f);
  const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
  const filters = activeFilterCount(f);
  // Filters that live in the folded panel, so it opens when one is in use.
  const deep = [f.event, f.category, f.minPaise, f.maxPaise, f.from, f.to, f.offers].filter((v) => v !== undefined).length;
  // Nothing found for typed words: offer the closest event name (typos like "sprng fest").
  const suggestion = result.total === 0 && f.q ? closestName(f.q, events.map((e) => e.name)) : null;
  const dateInput = (d?: Date, inclusive = false) => (d ? toLocalInput(inclusive ? new Date(d.getTime() - 86_400_000) : d).slice(0, 10) : "");
  // Nobody has listed anything: searching and filtering nothing is noise, so the nights themselves show instead.
  const empty = totalAll === 0 && filters === 0;
  const coming = empty ? (await listUpcomingEvents(viewer.id)).filter((e) => e.status !== "cancelled").slice(0, 6) : [];
  const kinds = FORMATS.filter((x) => counts[x] || f.format === x);

  return (
    <Handoff><div className="w-full">
      <PageTitle
        title="Find tickets"
        wideActions
        sub={
          totalAll === 0 && filters === 0
            ? `hey ${firstName(viewer.displayName)}, no tickets up yet. Say which one you want, so sellers know someone's waiting.`
            : filters > 0
              ? `hey ${firstName(viewer.displayName)}, here's what matches.`
              : `hey ${firstName(viewer.displayName)}, ${totalAll.toLocaleString("en-IN")} ${totalAll === 1 ? "listing is" : "listings are"} live rn.`
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/events#suggest" variant="secondary">Add an event</ButtonLink>
            <ButtonLink href="/sell">Sell a ticket</ButtonLink>
          </div>
        }
      />
      {filters > 0 && (
        <TrackView name="search_performed" dedupeKey={`search:${withParams(sp, { page: undefined })}`} props={{ filters, results: result.total }} />
      )}

      {empty ? null : <>
      {/* Search first: it's what most people reach for. */}
      <SearchExpand action="/tickets" q={f.q} label="Search tickets" placeholder="Search events, tickets or venues" rest="wide" className="mb-4">
        {Object.entries({ format: f.format, deals: f.deals && "1", saved: f.saved && "1", n: f.minQty && String(f.minQty), event: f.event, category: f.category, sort: f.sort !== "newest" ? f.sort : undefined, ...Object.fromEntries(["min", "max", "from", "to", "offers"].map((k) => [k, typeof sp[k] === "string" ? sp[k] : undefined])) }).map(([k, v]) =>
          v ? <input key={k} type="hidden" name={k} value={v} /> : null,
        )}
      </SearchExpand>

      {/* One row of quick filters; it scrolls sideways on phones instead of wrapping. */}
      <nav aria-label="Quick filters" className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <Chip href={`/tickets${withParams(sp, { deals: f.deals ? undefined : "1", page: undefined })}`} on={Boolean(f.deals)} tone="buy">
          <Flame className="size-3.5" aria-hidden /> Good deals
        </Chip>
        <Chip href={`/tickets${withParams(sp, { saved: f.saved ? undefined : "1", page: undefined })}`} on={Boolean(f.saved)}>
          <Heart className={`size-3.5 ${f.saved ? "fill-current" : ""}`} aria-hidden /> Saved
        </Chip>
        {/* Going as a group: only listings with enough tickets for everyone. */}
        {[2, 3, 4].map((n) => (
          <Chip
            key={n}
            href={`/tickets${withParams(sp, { n: f.minQty === n ? undefined : String(n), page: undefined })}`}
            on={f.minQty === n}
            // The spoken name starts with the visible words, so voice control ("tap For 3+") still works.
            label={`For ${n}+: listings with at least ${n} tickets`}
          >
            For {n}+
          </Chip>
        ))}
        {kinds.length > 1 && (
          <>
            <span aria-hidden className="mx-1 my-2 w-px flex-none bg-border" />
            {kinds.map((x) => (
              <Chip key={x} href={`/tickets${withParams(sp, { format: f.format === x ? undefined : x, page: undefined })}`} on={f.format === x}>
                {FORMAT_LABEL[x]}
              </Chip>
            ))}
          </>
        )}
      </nav>

      </>}

      <section aria-labelledby="results-heading">
        {/* One line above the tickets: how many, the folded filters, the order. Opened, the filters take the full width below it. */}
        {empty ? <h2 id="results-heading" className="sr-only">Coming up</h2> : (
        <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-3">
          <h2 id="results-heading" className="mr-auto text-[15px] text-muted">
            {result.total === 0 ? "No matches" : <><span className="font-semibold text-ink">{result.events.toLocaleString("en-IN")}</span> {result.events === 1 ? "event" : "events"}<span className="max-sm:sr-only">, {result.total.toLocaleString("en-IN")} {result.total === 1 ? "listing" : "listings"}</span></>}
          </h2>
          {filters > 0 && <Link href="/tickets" className="tap px-1 text-sm text-muted underline hover:text-ink">Clear all</Link>}
          <details className="group open:order-last open:w-full">
            <summary className="flex h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-medium hover:border-control-hover [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-3.5" aria-hidden /> Filters{deep ? ` (${deep})` : ""}
              <ChevronDown aria-hidden className="size-3.5 flex-none text-muted transition-transform duration-300 group-open:rotate-180" />
            </summary>
            <div className="mt-3 rounded-[20px] border border-border bg-surface px-4 pt-4 pb-5 sm:px-5 sm:pt-5 sm:pb-6"><FilterForm f={f} events={events} dateInput={dateInput} /></div>
          </details>
          {result.total > 0 && <Menu label="Sort" icon={<ArrowUpDown className="size-3.5" aria-hidden />} items={Object.entries(SORTS).map(([key, label]) => ({ label, on: f.sort === key, href: `/tickets${withParams(sp, { sort: key === "newest" ? undefined : key, page: undefined })}` }))} />}
        </div>
        )}

        {result.stacks.length === 0 ? (
          f.saved && filters === 1 ? (
            <EmptyState title="nothing saved yet" action={<ButtonLink href="/tickets" variant="secondary">Browse tickets</ButtonLink>}>
              Tap the heart on any listing to keep it here. Only you can see what you save.
            </EmptyState>
          ) : filters > 0 ? (
            suggestion ? (
              <EmptyState
                title="nothing for that spelling."
                action={<ButtonLink href={`/tickets${withParams(sp, { q: suggestion, page: undefined })}`}>Did you mean {suggestion}?</ButtonLink>}
              >
                Search looks for the words as typed.
              </EmptyState>
            ) : (
              <EmptyState title="nothing matches that. yet." action={<ButtonLink href="/tickets" variant="secondary">Clear filters</ButtonLink>}>
                Try fewer filters, or check the event page; new listings show up there first.
              </EmptyState>
            )
          ) : (
            <>
              {coming.length > 0 && (
                <ul className="mb-6 grid gap-4 sm:grid-cols-2">
                  {coming.map((e) => (
                    <li key={e.id} className="relative">
                      <EventPoster event={e} href={`/events/${e.slug}`} bare />
                      <span className="absolute bottom-5 left-5 z-[1]"><WantButton eventId={e.id} wanted={Boolean(e.iWant)} count={e.wantCount ?? 0} solid /></span>
                    </li>
                  ))}
                </ul>
              )}
              <EmptyState title="got a spare?" action={<ButtonLink href="/sell">List yours</ButtonLink>}>Yours would be the first one people see.</EmptyState>
            </>
          )
        ) : (
          <StackGrid
            key={withParams(sp, {})}
            searchKey={withParams(sp, {})}
            piles={result.stacks.map((s) => ({
              eventId: s.eventId, eventSlug: s.items[0].eventSlug, college: s.items[0].eventHostCollege ?? viewer.collegeShortName, venue: s.items[0].eventVenue ?? null,
              total: s.total, tickets: s.tickets, fromPaise: s.fromPaise, items: s.items.map((l) => toPileTicket(l, viewer.id)),
            }))}
          />
        )}

        {result.pages > 1 && (
          <nav aria-label="Pages" className="mt-10 flex items-center justify-between gap-4">
            {result.page > 1 ? (
              <Link className={buttonClass("secondary")} href={`/tickets${withParams(sp, { page: String(result.page - 1) })}`} rel="prev">
                Previous
              </Link>
            ) : <span />}
            <span className="num text-sm text-muted">Page {result.page} of {result.pages}</span>
            {result.page < result.pages ? (
              <Link className={buttonClass("secondary")} href={`/tickets${withParams(sp, { page: String(result.page + 1) })}`} rel="next">
                Next
              </Link>
            ) : <span />}
          </nav>
        )}
        <p className="mt-10 text-center text-[13px] text-muted">
          Only verified students, only events that allow resale. Green prices are under face value or the going rate.
        </p>
      </section>
    </div></Handoff>
  );
}

function Chip({ href, on, tone, label, children }: { href: string; on: boolean; tone?: "buy"; label?: string; children: React.ReactNode }) {
  const onClass = tone === "buy" ? "border-buy bg-buy text-white" : "border-primary bg-primary text-on-primary";
  return (
    <Link
      href={href}
      aria-current={on ? "true" : undefined}
      aria-label={label}
      className={`inline-flex h-11 flex-none items-center sm:h-9 gap-1.5 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-[background-color,border-color,transform] duration-150 active:scale-95 ${
        on ? onClass : "border-border bg-surface text-ink hover:border-control-hover"
      }`}
    >
      {children}
    </Link>
  );
}

function FilterForm({
  f,
  events,
  dateInput,
}: {
  f: ReturnType<typeof parseFilters>;
  events: { id: string; slug: string; name: string }[];
  dateInput: (d?: Date, inclusive?: boolean) => string;
}) {
  return (
    <form method="get" action="/tickets" className="grid gap-5 sm:grid-cols-2">
      {f.q && <input type="hidden" name="q" value={f.q} />}
      {f.format && <input type="hidden" name="format" value={f.format} />}
      {f.deals && <input type="hidden" name="deals" value="1" />}
      {f.saved && <input type="hidden" name="saved" value="1" />}
      {f.minQty && <input type="hidden" name="n" value={f.minQty} />}
      {f.sort !== "newest" && <input type="hidden" name="sort" value={f.sort} />}
      <Field label="Event" htmlFor="f-event">
        <Select id="f-event" name="event" defaultValue={f.event ?? ""}>
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.slug}>{e.name}</option>
          ))}
        </Select>
      </Field>
      <Field label="Kind of event" htmlFor="f-category">
        <Select id="f-category" name="category" defaultValue={f.category ?? ""}>
          <option value="">Any</option>
          {Object.entries(EVENT_CATEGORIES).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
      </Field>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-medium">Price per ticket (₹)</legend>
        <Input aria-label="Minimum price in rupees" name="min" inputMode="numeric" placeholder="Min" className="min-w-0" defaultValue={f.minPaise !== undefined ? paiseToInput(f.minPaise) : ""} />
        <Input aria-label="Maximum price in rupees" name="max" inputMode="numeric" placeholder="Max" className="min-w-0" defaultValue={f.maxPaise !== undefined ? paiseToInput(f.maxPaise) : ""} />
      </fieldset>
      <DayFilter from={dateInput(f.from)} to={dateInput(f.to, true)} today={toLocalInput(new Date()).slice(0, 10)} />
      <div className="flex items-end pb-2">
        <Checkbox id="f-offers" name="offers" value="1" defaultChecked={f.offers} label="Open to offers" hint="Sellers happy to bargain." />
      </div>
      <div className="flex gap-3 sm:col-span-2">
        <button className={buttonClass("dark")}>Show tickets</button>
        <Link href="/tickets" className={buttonClass("ghost")}>Reset</Link>
      </div>
    </form>
  );
}
