import "server-only";
import { deskMail } from "@/mail/mails";
import { after } from "next/server";
import {
  effectiveStatus, eventCloseTime, publishDecision, sellerCan,
  type EventFacts, type ListingStatus, type SellerAction, type TicketFormat, type HandoverMethod,
} from "@/lib/listing-rules";
import type { ListingInput } from "@/lib/validation";
import { MIN_MARKET_SAMPLE } from "@/lib/deal";
import type { EntryRule } from "@/lib/entry-rules";
import { asSystem, asUser, pgCode, PG, type Tx } from "./db";
import { available, eventOptionsIn } from "./events";
import { track } from "./analytics";
import { allow } from "./rate-limit";
import { SELLING_PAUSED } from "./site-settings";
import { alertAdmin, alertListed, alertWanted } from "./alerts";

export interface ListingCard {
  id: string;
  eventId: string;
  eventSlug: string;
  eventName: string;
  eventStartsAt: Date;
  eventEndsAt: Date | null;
  eventDateTentative: boolean;
  eventStatus: EventFacts["status"];
  transferPolicy: EventFacts["transferPolicy"];
  eventIsFixture: boolean;
  ticketTypeName: string;
  faceValuePaise: number | null;
  format: TicketFormat;
  quantity: number;
  askingPricePaise: number;
  originalPricePaise: number | null;
  priceNegotiable: boolean;
  /** Multi-ticket deal: this price per ticket when buying at least bulkMinQuantity. */
  bulkMinQuantity: number | null;
  bulkPricePaise: number | null;
  handoverMethod: HandoverMethod;
  meetupArea: string | null;
  status: ListingStatus;
  expiresAt: Date;
  publishedAt: Date | null;
  createdAt: Date;
  sellerId: string;
  sellerName: string;
  sellerVerified: boolean;
  /** The seller's college short name, when it isn't the viewer's own college. */
  sellerCollege?: string | null;
  /** The college that runs the event, when it isn't the viewer's own. */
  eventHostCollege?: string | null;
  eventCategory?: string;
  eventPhoto?: number | null;
  eventVenue?: string | null;
  /** When the seller last said "still have it". */
  confirmedAt: Date | null;
  entryRule: EntryRule;
  entryNote: string | null;
  /** Median asking price of live listings for the same ticket type, and how many there are. */
  marketMedianPaise?: number | null;
  marketCount?: number | null;
  /** The viewer saved it. */
  saved?: boolean;
  /** The event's cover image version, when it has one. */
  eventCoverVersion?: number | null;
  /** What the price was before the seller lowered it, for a week after the cut (set by the database). */
  previousPricePaise: number | null;
}

export interface SellerStats {
  /** Handovers both sides confirmed as completed. */
  handovers: number;
  replies: number;
  /** Typical time to answer a request, when there are enough answers to say. */
  medianReplyMinutes: number | null;
}

export interface ListingDetail extends ListingCard {
  ticketTypeId: string;
  /** The listing college filter (only the seller and the event moderators get rows): empty = anyone who can see the event. */
  buyerCollegeIds: string[];
  buyerCollegeNames: string[];
  handoverNotes: string | null;
  sellerNotes: string | null;
  statusReason: string | null;
  reviewedAt: Date | null;
  version: number;
  updatedAt: Date;
  sellerMemberSince: Date;
  sellerActiveListings: number;
  eventVenue: string | null;
}

export function eventFacts(l: Pick<ListingCard, "eventStatus" | "transferPolicy" | "eventStartsAt" | "eventEndsAt">): EventFacts {
  return { status: l.eventStatus, transferPolicy: l.transferPolicy, startsAt: l.eventStartsAt, endsAt: l.eventEndsAt };
}

/** The status a person should see, accounting for expiry and cancelled events. */
export function displayStatus(l: ListingCard, now = new Date()): ListingStatus {
  return effectiveStatus(l, eventFacts(l), now);
}

const CARD_COLUMNS = (tx: Tx) => tx`
  l.id, l.event_id, e.slug as event_slug, e.name as event_name, e.starts_at as event_starts_at,
  e.ends_at as event_ends_at, e.date_tentative as event_date_tentative, e.status as event_status, e.transfer_policy, e.is_fixture as event_is_fixture,
  t.name as ticket_type_name, t.face_value_paise, l.format, l.quantity, l.asking_price_paise, l.original_price_paise,
  l.price_negotiable, l.bulk_min_quantity, l.bulk_price_paise, case when l.price_dropped_at > now() - interval '7 days' then l.previous_price_paise end as previous_price_paise,
  l.confirmed_at, e.entry_rule, e.entry_note, l.handover_method, l.meetup_area, l.status, l.expires_at, l.published_at, l.created_at,
  l.seller_id, p.display_name as seller_name, (p.email_verified_at is not null) as seller_verified,
  case when p.college_id = restix.my_college_id() then null
       else (select sc.short_name from restix.colleges sc where sc.id = p.college_id) end as seller_college,
  case when e.college_id = restix.my_college_id() then null
       else (select ec.short_name from restix.colleges ec where ec.id = e.college_id) end as event_host_college, e.venue as event_venue, e.category as event_category, e.photo as event_photo,
  (select ec.version from restix.event_covers ec where ec.event_id = l.event_id) as event_cover_version`;

// "t.event_id = l.event_id" is always true (check_listing_rules refuses a ticket type from another
// event), but saying it lets the planner join ticket types through the event. Without it, a word
// search (which reads e and t together) made it pair every event with every ticket type first:
// about 4 s per search at launch volume.
const CARD_FROM = (tx: Tx) => tx`
  restix.ticket_listings l
  join restix.events e on e.id = l.event_id
  join restix.ticket_types t on t.id = l.ticket_type_id and t.event_id = l.event_id
  join restix.profiles p on p.id = l.seller_id`;

// The going rate for the same ticket type (lib/deal.ts turns it into a price tier), plus whether
// the viewer saved the listing. RLS scopes both to what the viewer can see.
const MARKET_JOIN = (tx: Tx) => tx`
  left join lateral (
    select percentile_cont(0.5) within group (order by m.asking_price_paise) as median, count(*)::int as n
    from restix.ticket_listings m
    where m.event_id = l.event_id and m.ticket_type_id = l.ticket_type_id and m.status = 'active' and m.expires_at > now()
  ) mk on true`;
// The same going rate, computed once per event and ticket type in one grouped pass. For filtering
// on deals across many rows: the lateral form above runs once per row, which at launch volume
// (thousands of matching listings) cost seconds per search. MATERIALIZED makes Postgres compute it
// exactly once per query; without it the planner (expecting one row) recomputed it per listing.
// Use MARKET_GROUPED_CTE in the query's WITH and MARKET_GROUPED as the join.
const MARKET_GROUPED_CTE = (tx: Tx) => tx`
  market_all as materialized (
    select m.event_id, m.ticket_type_id, percentile_cont(0.5) within group (order by m.asking_price_paise) as median, count(*)::int as n
    from restix.ticket_listings m
    where m.status = 'active' and m.expires_at > now()
    group by m.event_id, m.ticket_type_id
  )`;
const MARKET_GROUPED = (tx: Tx) => tx`
  left join market_all mk on mk.event_id = l.event_id and mk.ticket_type_id = l.ticket_type_id`;
const MARKET_COLUMNS = (tx: Tx) => tx`
  mk.median as market_median_paise, mk.n as market_count,
  exists (select 1 from restix.saved_listings s where s.listing_id = l.id and s.user_id = auth.uid()) as saved`;

// SQL twin of dealFor(...).alert: at least 10% under face value, or under the going rate.
const IS_DEAL = (tx: Tx) => tx`(case
  when t.face_value_paise > 0 then l.asking_price_paise <= t.face_value_paise * 0.9
  when mk.n >= ${MIN_MARKET_SAMPLE} and mk.median > 0 then l.asking_price_paise <= round(mk.median) * 0.9
  else false end)`;

export const SORTS = {
  newest: "Newest",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  soonest: "Event date: soonest",
} as const;
export type SortKey = keyof typeof SORTS;

export interface SearchFilters {
  q?: string;
  event?: string; // slug
  category?: string;
  format?: TicketFormat;
  minPaise?: number;
  maxPaise?: number;
  from?: Date;
  to?: Date;
  offers?: boolean;
  deals?: boolean;
  saved?: boolean;
  /** At least this many tickets in the listing (1 to 10; anything else is ignored). */
  minQty?: number;
  sort?: SortKey;
  page?: number;
}

export const PAGE_SIZE = 18;

function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** The words of a search, at most five: "spring wristband" finds Spring Fest wristbands. */
function words(q: string): string[] {
  return q.split(/\s+/).filter(Boolean).slice(0, 5);
}

function validQty(n: number | undefined): n is number {
  return n !== undefined && Number.isInteger(n) && n >= 1 && n <= 10;
}

/**
 * The WHERE clause for browsing: available, plus the chosen filters. Which listings the viewer may
 * see (own college, events open to it, listing college filters) is the listings read policy.
 */
function filterSql(tx: Tx, f: SearchFilters, includeFormat = true) {
  return tx`
    ${available(tx)}
    ${words(f.q ?? "").length ? tx`and (e.name || ' ' || t.name || ' ' || coalesce(e.venue, '')) ilike all (${words(f.q ?? "").map(likePattern)}::text[])` : tx``}
    ${f.event ? tx`and e.slug = ${f.event}` : tx``}
    ${f.category ? tx`and e.category = ${f.category}` : tx``}
    ${includeFormat && f.format ? tx`and l.format = ${f.format}` : tx``}
    ${f.minPaise !== undefined ? tx`and l.asking_price_paise >= ${f.minPaise}` : tx``}
    ${f.maxPaise !== undefined ? tx`and l.asking_price_paise <= ${f.maxPaise}` : tx``}
    ${f.from ? tx`and e.starts_at >= ${f.from}` : tx``}
    ${f.to ? tx`and e.starts_at < ${f.to}` : tx``}
    ${f.offers ? tx`and l.price_negotiable` : tx``}
    ${f.deals ? tx`and ${IS_DEAL(tx)}` : tx``}
    ${validQty(f.minQty) ? tx`and l.quantity >= ${f.minQty}` : tx``}
    ${f.saved ? tx`and exists (select 1 from restix.saved_listings s where s.listing_id = l.id and s.user_id = auth.uid())` : tx``}`;
}

/** Available listings for the viewer's college, filtered and paged. RLS scopes the rows. */
export async function searchListings(viewerId: string, f: SearchFilters): Promise<{ items: ListingCard[]; total: number; page: number; pages: number }> {
  await sweepAfterResponse();
  return asUser(viewerId, (tx) => searchIn(tx, f));
}

/** One event's listings on /tickets: they share a tile instead of filling the page with the same event. */
export interface ListingStack {
  eventId: string;
  /** Every listing that matches, even beyond the ones loaded here. */
  total: number;
  tickets: number;
  fromPaise: number;
  /** In the order asked for (cheapest first by default inside an event), at most PER_STACK. */
  items: ListingCard[];
}
export const STACKS_PER_PAGE = 12;
export const PER_STACK = 9;

/**
 * The /tickets page in one transaction: the filter-card counts, a page of events with their
 * listings and the event menu. The total is derived from the per-format counts (they use the same
 * filters minus the format), which saves a second count over every visible listing.
 */
export async function browseListings(viewerId: string, f: SearchFilters): Promise<{
  stacks: ListingStack[]; total: number; events: number; page: number; pages: number;
  counts: Record<string, number>;
  options: { id: string; slug: string; name: string }[];
}> {
  await sweepAfterResponse();
  return asUser(viewerId, async (tx) => {
    const counts = await formatCountsIn(tx, f);
    const total = f.format ? (counts[f.format] ?? 0) : Object.values(counts).reduce((a, b) => a + b, 0);
    const found = await stacksIn(tx, f);
    const options = await eventOptionsIn(tx);
    return { ...found, total, counts, options };
  });
}

/** A page of events in the order of their best listing under the chosen sort, each with its listings. */
async function stacksIn(tx: Tx, f: SearchFilters): Promise<{ stacks: ListingStack[]; events: number; page: number; pages: number }> {
  const where = filterSql(tx, f);
  const order = ORDER(tx, f);
  const market = f.deals ? tx`${MARKET_GROUPED_CTE(tx)},` : tx``;
  const [{ events }] = await tx<{ events: number }[]>`
    ${f.deals ? tx`with ${MARKET_GROUPED_CTE(tx)}` : tx``}
    select count(distinct l.event_id)::int as events from ${CARD_FROM(tx)} ${f.deals ? MARKET_GROUPED(tx) : tx``} where ${where}`;
  const pages = Math.max(1, Math.ceil(events / STACKS_PER_PAGE));
  const page = Math.min(Math.max(1, Math.min(f.page ?? 1, 500)), pages);
  const rows = await tx<(ListingCard & { stackTotal: number; stackTickets: number; stackFrom: number })[]>`
    with ${market} matched as (
      select l.id, l.event_id, l.quantity, l.asking_price_paise, row_number() over (order by ${order}, l.id) as pos
      from ${CARD_FROM(tx)} ${f.deals ? MARKET_GROUPED(tx) : tx``} where ${where}
    ), ev as (
      select event_id, min(pos) as first, count(*)::int as n, sum(quantity)::int as tickets, min(asking_price_paise) as low
      from matched group by event_id order by 2 limit ${STACKS_PER_PAGE} offset ${(page - 1) * STACKS_PER_PAGE}
    ), pg as (
      select m.id, ev.first, ev.n, ev.tickets, ev.low,
             row_number() over (partition by m.event_id order by ${f.sort === "price_desc" ? tx`m.asking_price_paise desc` : tx`m.asking_price_paise asc`}, m.pos) as place
      from matched m join ev on ev.event_id = m.event_id
    )
    select ${CARD_COLUMNS(tx)}, ${MARKET_COLUMNS(tx)}, pg.n as stack_total, pg.tickets as stack_tickets, pg.low as stack_from
    from pg join (${CARD_FROM(tx)}) on l.id = pg.id ${MARKET_JOIN(tx)}
    where pg.place <= ${PER_STACK}
    order by pg.first, pg.place`;
  const stacks: ListingStack[] = [];
  for (const { stackTotal, stackTickets, stackFrom, ...card } of rows) {
    let s = stacks.at(-1);
    if (s?.eventId !== card.eventId) stacks.push((s = { eventId: card.eventId, total: stackTotal, tickets: stackTickets, fromPaise: stackFrom, items: [] }));
    s!.items.push(card as ListingCard);
  }
  return { stacks, events, page, pages };
}

const ORDER = (tx: Tx, f: SearchFilters) => ({
  newest: tx`l.published_at desc nulls last, l.created_at desc`,
  price_asc: tx`l.asking_price_paise asc, l.created_at desc`,
  price_desc: tx`l.asking_price_paise desc, l.created_at desc`,
  soonest: tx`e.starts_at asc, l.asking_price_paise asc`,
})[f.sort ?? "newest"];

async function searchIn(tx: Tx, f: SearchFilters): Promise<{ items: ListingCard[]; total: number; page: number; pages: number }> {
  const requested = Math.max(1, Math.min(f.page ?? 1, 500));
  const where = filterSql(tx, f);
  const order = ORDER(tx, f);
  // Counting only needs the going rate when filtering by it.
  const total = (await tx<{ total: number }[]>`
    ${f.deals ? tx`with ${MARKET_GROUPED_CTE(tx)}` : tx``}
    select count(*)::int as total from ${CARD_FROM(tx)} ${f.deals ? MARKET_GROUPED(tx) : tx``} where ${where}`)[0].total;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested, pages);
  // Two steps: pick the page's rows (no going rate needed unless filtering on deals), then fill in
  // the card columns and the going rate for those rows only.
  const items = await tx<ListingCard[]>`
    with ${f.deals ? tx`${MARKET_GROUPED_CTE(tx)},` : tx``} pg as (
      select l.id, row_number() over (order by ${order}, l.id) as pos
      from ${CARD_FROM(tx)} ${f.deals ? MARKET_GROUPED(tx) : tx``}
      where ${where}
      order by ${order}, l.id
      limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}
    )
    select ${CARD_COLUMNS(tx)}, ${MARKET_COLUMNS(tx)}
    from pg join (${CARD_FROM(tx)}) on l.id = pg.id ${MARKET_JOIN(tx)}
    order by pg.pos`;
  return { items, total, page, pages };
}

/** Available listings per format under the same filters (format excluded), for the filter cards. */
export async function formatCounts(viewerId: string, f: SearchFilters): Promise<Record<string, number>> {
  return asUser(viewerId, (tx) => formatCountsIn(tx, f));
}

async function formatCountsIn(tx: Tx, f: SearchFilters): Promise<Record<string, number>> {
  const rows = await tx<{ format: string; n: number }[]>`
    ${f.deals ? tx`with ${MARKET_GROUPED_CTE(tx)}` : tx``}
    select l.format, count(*)::int as n from ${CARD_FROM(tx)} ${f.deals ? MARKET_GROUPED(tx) : tx``}
    where ${filterSql(tx, f, false)}
    group by l.format`;
  return Object.fromEntries(rows.map((r) => [r.format, r.n]));
}

/** Most recently published available listings, for the signed-in home. */
export async function recentListings(viewerId: string, limit = 6): Promise<ListingCard[]> {
  return (await searchListings(viewerId, { sort: "newest" })).items.slice(0, limit);
}

export async function getListing(viewerId: string, id: string): Promise<ListingDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return asUser(viewerId, async (tx) => {
    const [row] = await tx<ListingDetail[]>`
      select ${CARD_COLUMNS(tx)}, ${MARKET_COLUMNS(tx)},
             l.ticket_type_id, l.handover_notes, l.seller_notes, l.status_reason, l.reviewed_at,
             l.version, l.updated_at, p.created_at as seller_member_since,
             coalesce((select array_agg(b.college_id) from restix.listing_buyer_colleges b where b.listing_id = l.id), '{}') as buyer_college_ids,
             coalesce((select array_agg(bc.short_name order by bc.short_name) from restix.listing_buyer_colleges b
                       join restix.colleges bc on bc.id = b.college_id where b.listing_id = l.id), '{}') as buyer_college_names,
             (select count(*)::int from restix.ticket_listings x join restix.events xe on xe.id = x.event_id
               where x.seller_id = l.seller_id and x.status = 'active' and x.expires_at > now()
                 and coalesce(xe.ends_at, xe.starts_at) > now()) as seller_active_listings
      from ${CARD_FROM(tx)} ${MARKET_JOIN(tx)} where l.id = ${id}`;
    return row ?? null;
  });
}

export async function myListings(viewerId: string): Promise<(ListingCard & { openInquiries: number; version: number })[]> {
  return asUser(viewerId, (tx) => tx<(ListingCard & { openInquiries: number; version: number })[]>`
    select ${CARD_COLUMNS(tx)}, ${MARKET_COLUMNS(tx)}, l.version,
           (select count(*)::int from restix.inquiries i where i.listing_id = l.id and i.status = 'pending'
              and e.starts_at >= now() - interval '24 hours') as open_inquiries
    from ${CARD_FROM(tx)} ${MARKET_JOIN(tx)} where l.seller_id = ${viewerId}
    order by l.updated_at desc limit 200`);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type WriteResult<T = { id: string }> =
  | ({ ok: true; message?: string } & T)
  | { ok: false; error: string; field?: string };

interface EventRow extends EventFacts { id: string; collegeId: string; name: string }

// Which events: the events read policy (own college, or an event open to it). check_listing_rules
// checks the same in the database.
async function loadEventForListing(tx: Tx, eventId: string, ticketTypeId: string): Promise<{ event: EventRow; faceValuePaise: number | null } | null> {
  const [row] = await tx<(EventRow & { faceValuePaise: number | null })[]>`
    select e.id, e.college_id, e.name, e.status, e.transfer_policy, e.starts_at, e.ends_at, t.face_value_paise
    from restix.events e join restix.ticket_types t on t.event_id = e.id
    where e.id = ${eventId} and t.id = ${ticketTypeId}`;
  if (!row) return null;
  const { faceValuePaise, ...event } = row;
  return { event, faceValuePaise };
}

/** A listing write; without buyerScope an edit leaves the college filter as it is. */
export type ListingWrite = Omit<ListingInput, "buyerScope" | "buyerCollegeIds"> & {
  buyerScope?: ListingInput["buyerScope"];
  buyerCollegeIds?: string[];
};

/**
 * Saves a listing college filter. Keeps only colleges the event is open to; none, or every one of
 * them, means "anyone who can see the event" and is stored as no rows. The database checks the
 * same (listing_buyers_insert).
 */
async function setBuyerColleges(tx: Tx, listingId: string, eventId: string, wanted: string[]): Promise<void> {
  const open = await tx<{ id: string }[]>`
    select c.id from restix.colleges c where restix.college_sees_event(${eventId}, c.id)`;
  const allowed = new Set(open.map((c) => c.id));
  const keep = [...new Set(wanted)].filter((id) => allowed.has(id));
  await tx`delete from restix.listing_buyer_colleges where listing_id = ${listingId}`;
  if (keep.length === 0 || keep.length === allowed.size) return;
  await tx`insert into restix.listing_buyer_colleges (listing_id, college_id)
    select ${listingId}, unnest(${keep}::uuid[])`;
}

function defaultExpiry(event: EventFacts): Date {
  return eventCloseTime(event);
}

export async function createListing(viewerId: string, input: ListingWrite, intent: "draft" | "publish"): Promise<WriteResult> {
  if (!(await allow("createListing", viewerId))) {
    return { ok: false, error: "You've created a lot of listings today. Try again tomorrow." };
  }
  try {
    const result = await asUser(viewerId, async (tx): Promise<WriteResult> => {
      const loaded = await loadEventForListing(tx, input.eventId, input.ticketTypeId);
      if (!loaded) return { ok: false, error: "That event or ticket type isn't available.", field: "eventId" };
      const { event, faceValuePaise } = loaded;
      const expiresAt = input.expiresAt ?? defaultExpiry(event);
      let status: ListingStatus = "draft";
      let message: string | undefined;
      if (intent === "publish") {
        const decision = publishDecision(
          { status: "draft", expiresAt, askingPricePaise: input.askingPrice, originalPricePaise: input.originalPrice, faceValuePaise },
          event,
        );
        if (!decision.ok) return { ok: false, error: decision.reason, field: decision.field };
        status = decision.status;
        message = decision.ok && decision.status === "pending_review" ? decision.note : undefined;
      } else if (expiresAt > eventCloseTime(event)) {
        return { ok: false, error: "A listing can't stay open after the event ends.", field: "expiresAt" };
      }
      const [row] = await tx<{ id: string }[]>`
        insert into restix.ticket_listings (event_id, ticket_type_id, seller_id, format, quantity, asking_price_paise,
          original_price_paise, price_negotiable, bulk_min_quantity, bulk_price_paise, handover_method, meetup_area,
          handover_notes, seller_notes, status, expires_at, published_at)
        values (${event.id}, ${input.ticketTypeId}, ${viewerId}, ${input.format}, ${input.quantity}, ${input.askingPrice},
          ${input.originalPrice}, ${input.priceNegotiable}, ${input.bulkMinQuantity}, ${input.bulkPrice},
          ${input.handoverMethod}, ${input.meetupArea},
          ${input.handoverNotes}, ${input.sellerNotes}, ${status}, ${expiresAt},
          ${status === "active" ? new Date() : null})
        returning id`;
      await setBuyerColleges(tx, row.id, event.id, input.buyerScope === "only" ? (input.buyerCollegeIds ?? []) : []);
      return { ok: true, id: row.id, message };
    });
    if (result.ok) {
      await track("listing_created", { userId: viewerId, listingId: result.id, eventId: input.eventId, props: { format: input.format, intent } });
      if (intent === "publish") await track("listing_published", { userId: viewerId, listingId: result.id, eventId: input.eventId, props: { review: !!result.message } });
      if (intent === "publish") await announce(result.id, Boolean(result.message));
    }
    return result;
  } catch (err) {
    return writeError(err);
  }
}

export async function updateListing(viewerId: string, id: string, expectedVersion: number, input: ListingWrite): Promise<WriteResult> {
  if (!(await allow("editListing", viewerId))) return { ok: false, error: "Too many edits in a short time. Wait a few minutes." };
  try {
    const result = await asUser(viewerId, async (tx): Promise<WriteResult> => {
      const [current] = await tx<{ status: ListingStatus; version: number; eventId: string; expiresAt: Date }[]>`
        select status, version, event_id, expires_at from restix.ticket_listings
        where id = ${id} and seller_id = ${viewerId} for update`;
      if (!current) return { ok: false, error: "Listing not found." };
      if (current.version !== expectedVersion) return { ok: false, error: STALE };
      if (input.eventId !== current.eventId) return { ok: false, error: "A listing's event can't be changed. Create a new listing instead.", field: "eventId" };
      const loaded = await loadEventForListing(tx, input.eventId, input.ticketTypeId);
      if (!loaded) return { ok: false, error: "That ticket type isn't available.", field: "ticketTypeId" };
      const status = effectiveStatus(current, loaded.event);
      if (!sellerCan("edit", status)) return { ok: false, error: `A ${status.replace("_", " ")} listing can't be edited.` };
      // The form always sends the field: empty means "when the event ends" (the default), not "unchanged".
      const expiresAt = input.expiresAt ?? defaultExpiry(loaded.event);
      // Tickets already promised to buyers (accepted, handover not recorded yet) can't be edited away.
      const [{ promised }] = await tx<{ promised: number }[]>`
        select coalesce(sum(i.quantity_requested), 0)::int as promised from restix.inquiries i
        where i.listing_id = ${id} and i.status = 'accepted'
          and not exists (select 1 from restix.transaction_confirmations c
                           where c.inquiry_id = i.id and c.user_id = ${viewerId}
                             and (c.outcome in ('not_completed', 'disputed') or c.stock_released))`;
      if (input.quantity < promised) {
        return { ok: false, error: `You've said yes to ${promised} ${promised === 1 ? "ticket" : "tickets"} on this listing, so keep at least ${promised}.`, field: "quantity" };
      }
      let nextStatus = current.status;
      if (status === "active" || status === "paused" || status === "pending_review") {
        const decision = publishDecision(
          { status, expiresAt, askingPricePaise: input.askingPrice, originalPricePaise: input.originalPrice, faceValuePaise: loaded.faceValuePaise },
          loaded.event,
        );
        if (!decision.ok) return { ok: false, error: decision.reason, field: decision.field };
        // A live listing whose event now needs review goes back to review.
        if (decision.status === "pending_review" && status !== "paused") nextStatus = "pending_review";
      } else if (expiresAt > eventCloseTime(loaded.event)) {
        return { ok: false, error: "A listing can't stay open after the event ends.", field: "expiresAt" };
      }
      const rows = await tx`
        update restix.ticket_listings set
          ticket_type_id = ${input.ticketTypeId}, format = ${input.format}, quantity = ${input.quantity},
          asking_price_paise = ${input.askingPrice}, original_price_paise = ${input.originalPrice},
          price_negotiable = ${input.priceNegotiable}, handover_method = ${input.handoverMethod},
          bulk_min_quantity = ${input.bulkMinQuantity}, bulk_price_paise = ${input.bulkPrice},
          meetup_area = ${input.meetupArea}, handover_notes = ${input.handoverNotes}, seller_notes = ${input.sellerNotes},
          expires_at = ${expiresAt}, status = ${nextStatus}, version = version + 1
        where id = ${id} and version = ${expectedVersion}
        returning id`;
      if (rows.length === 0) return { ok: false, error: STALE };
      if (input.buyerScope !== undefined) {
        await setBuyerColleges(tx, id, input.eventId, input.buyerScope === "only" ? (input.buyerCollegeIds ?? []) : []);
      }
      return { ok: true, id };
    });
    if (result.ok) await track("listing_edited", { userId: viewerId, listingId: id });
    return result;
  } catch (err) {
    return writeError(err);
  }
}

/**
 * Only the price, from the seller's own list. Goes through the full edit, so every rule still applies. A
 * multi-ticket deal that would no longer be cheaper than the new price is dropped with it.
 */
export async function changePrice(viewerId: string, id: string, version: number, askingPrice: number): Promise<WriteResult> {
  const l = await getListing(viewerId, id);
  if (!l || l.sellerId !== viewerId) return { ok: false, error: "Listing not found." };
  const deal = l.bulkPricePaise !== null && l.bulkPricePaise < askingPrice;
  return updateListing(viewerId, id, version, {
    eventId: l.eventId, ticketTypeId: l.ticketTypeId, format: l.format, quantity: l.quantity, askingPrice, originalPrice: l.originalPricePaise,
    priceNegotiable: l.priceNegotiable, handoverMethod: l.handoverMethod, bulkMinQuantity: deal ? l.bulkMinQuantity : null, bulkPrice: deal ? l.bulkPricePaise : null,
    meetupArea: l.meetupArea, handoverNotes: l.handoverNotes, sellerNotes: l.sellerNotes, expiresAt: l.expiresAt,
  });
}

/** What the viewer's finished sales came to: their own records, only for their own page. */
export async function soldTotal(viewerId: string): Promise<{ tickets: number; paise: number }> {
  const [row] = await asUser(viewerId, (tx) => tx<{ tickets: number; paise: string | number }[]>`
    select coalesce(sum(i.quantity_requested), 0)::int as tickets, coalesce(sum(i.quantity_requested * coalesce(i.agreed_price_paise, l.asking_price_paise)), 0)::bigint as paise
    from restix.inquiries i join restix.ticket_listings l on l.id = i.listing_id
    join restix.transaction_confirmations c on c.inquiry_id = i.id and c.user_id = ${viewerId} and c.outcome = 'completed'
    where i.seller_id = ${viewerId}`);
  return { tickets: row?.tickets ?? 0, paise: Number(row?.paise ?? 0) };
}

/** A listing just went live (tell people who want one) or went to review (tell the moderators). */
async function announce(id: string, review: boolean): Promise<void> {
  if (!review) { await alertListed(id); return alertWanted(id); }
  return alertAdmin("review", id, deskMail({ subject: "A listing needs checking", tag: "check this one", title: "a ticket is waiting.", facts: ["Not live yet", "Its event has a resale rule to check"], line: "The seller can't sell until someone looks at it.", button: "Check it", href: "/admin/reviews" }));
}

/** "Still have it?": the seller says yes, so buyers see it was confirmed. */
export async function confirmListing(viewerId: string, id: string): Promise<boolean> {
  if (!(await allow("editListing", viewerId))) return false;
  const [row] = await asUser(viewerId, (tx) => tx<{ ok: boolean }[]>`select restix.confirm_listing(${id}) as ok`);
  return Boolean(row?.ok);
}

const NEXT_STATUS: Partial<Record<SellerAction, ListingStatus>> = {
  pause: "paused",
  resume: "active",
  mark_sold: "sold",
  mark_unavailable: "unavailable",
  withdraw: "draft",
};

export async function sellerAction(viewerId: string, id: string, expectedVersion: number, action: SellerAction): Promise<WriteResult> {
  if (!(await allow("editListing", viewerId))) return { ok: false, error: "Too many changes in a short time. Wait a few minutes." };
  try {
    const result = await asUser(viewerId, async (tx): Promise<WriteResult & { closed?: boolean; published?: boolean }> => {
      const [row] = await tx<(ListingCard & { version: number; inquiries: number })[]>`
        select ${CARD_COLUMNS(tx)}, l.version,
          (select count(*)::int from restix.inquiries i where i.listing_id = l.id) as inquiries
        from ${CARD_FROM(tx)} where l.id = ${id} and l.seller_id = ${viewerId} for update of l`;
      if (!row) return { ok: false, error: "Listing not found." };
      if (row.version !== expectedVersion) return { ok: false, error: STALE };
      const status = displayStatus(row);
      if (!sellerCan(action, status)) {
        return { ok: false, error: `You can't ${action.replace("_", " ")} a listing that is ${status.replace("_", " ")}.` };
      }

      if (action === "delete") {
        // Deleting would erase buyers' conversations; keep the history and close it instead.
        if (row.inquiries > 0) {
          return { ok: false, error: "Buyers have contacted you about this listing, so it can't be deleted. Mark it sold or unavailable instead." };
        }
        const [{ openReports }] = await tx<{ openReports: number }[]>`
          select count(*)::int as open_reports from restix.reports where listing_id = ${id} and status in ('open', 'in_review')`;
        if (openReports > 0) {
          return { ok: false, error: "This listing has an open report, so it can't be deleted until a moderator reviews it. You can mark it unavailable instead." };
        }
        await tx`delete from restix.ticket_listings where id = ${id} and version = ${expectedVersion}`;
        return { ok: true, id, closed: true };
      }

      let next: ListingStatus;
      if (action === "publish") {
        const decision = publishDecision(row, eventFacts(row));
        if (!decision.ok) return { ok: false, error: decision.reason };
        // A moderator rejected it once: it goes back to them, never straight live.
        next = status === "rejected" ? "pending_review" : decision.status;
      } else if (action === "resume") {
        const decision = publishDecision(row, eventFacts(row));
        if (!decision.ok) return { ok: false, error: decision.reason };
        next = decision.status;
      } else {
        next = NEXT_STATUS[action]!;
      }

      const updated = await tx`
        update restix.ticket_listings
        set status = ${next}, version = version + 1,
            published_at = case when ${next} = 'active' and published_at is null then now() else published_at end
        where id = ${id} and version = ${expectedVersion} returning id`;
      if (updated.length === 0) return { ok: false, error: STALE };

      // Closing a listing closes its open conversations so buyers aren't left waiting.
      if (next === "sold" || next === "unavailable") {
        await tx`update restix.inquiries set status = 'closed'
                 where listing_id = ${id} and status = 'pending'`;
      }
      const message = next === "pending_review" ? "Sent to moderators for a quick policy check." : undefined;
      return { ok: true, id, message, closed: next === "sold" || next === "unavailable", published: next === "active" && action === "publish" };
    });
    if (result.ok) {
      if (result.closed) await track("listing_closed", { userId: viewerId, listingId: action === "delete" ? null : id, props: { action } });
      if (result.published) await track("listing_published", { userId: viewerId, listingId: id });
      if (action === "publish") await announce(id, Boolean(result.message));
    }
    return result.ok ? { ok: true, id: result.id, message: result.message } : result;
  } catch (err) {
    return writeError(err);
  }
}

const STALE = "This listing changed since you opened it (maybe in another tab). Reload the page to see the latest version.";

function writeError(err: unknown): { ok: false; error: string } {
  const code = pgCode(err);
  if (code === "RX001") return { ok: false, error: SELLING_PAUSED };
  if (code === PG.serializationFailure) return { ok: false, error: STALE };
  if (code === PG.insufficientPrivilege) return { ok: false, error: "You don't have permission to do that." };
  if (code === PG.checkViolation) return { ok: false, error: "Some values are out of range. Check the form and try again." };
  console.error("listing write failed", err instanceof Error ? err.message : err);
  return { ok: false, error: "Something went wrong saving your listing. Nothing was changed; please try again." };
}

/**
 * Keeps stored statuses tidy. Reads never depend on it (they compare expires_at with
 * now()), so it runs at most every five minutes, whenever someone searches.
 */
// When this server instance last asked the database whether a sweep is due. The database bucket
// still decides (once per 5 minutes across all instances); this only stops every search from
// writing to that one shared row, which under load made concurrent searches queue on its lock.
let lastSweepCheck = 0;
const SWEEP_CHECK_MS = 60_000;

async function maybeExpire(): Promise<void> {
  const now = Date.now();
  if (now - lastSweepCheck < SWEEP_CHECK_MS) return;
  lastSweepCheck = now;
  try {
    await asSystem(async (tx) => {
      const [{ due }] = await tx<{ due: boolean }[]>`select restix.hit_rate_limit('system:expire-sweep', 1, 300) as due`;
      if (due) await tx`select restix.expire_listings()`;
    });
  } catch (err) {
    console.error("expire sweep failed", err instanceof Error ? err.message : err);
  }
}

/**
 * Runs the sweep once the response is sent so searches don't wait on it. Outside a request
 * (tests, scripts) `after` throws, so the sweep runs inline as before.
 */
async function sweepAfterResponse(): Promise<void> {
  try {
    after(maybeExpire);
  } catch {
    await maybeExpire();
  }
}

export interface MarketHint {
  count: number;
  minPaise: number;
  medianPaise: number;
  maxPaise: number;
}

/** What other students are asking for the same ticket type, for the price hint on the Sell form. Aggregates only; null with fewer than 2 others. */
export async function marketHint(viewerId: string, eventId: string, ticketTypeId: string): Promise<MarketHint | null> {
  const [row] = await asUser(viewerId, (tx) => tx<{ n: number; lo: number | null; mid: number | null; hi: number | null }[]>`
    select count(*)::int as n, min(asking_price_paise)::int as lo,
           percentile_cont(0.5) within group (order by asking_price_paise)::int as mid, max(asking_price_paise)::int as hi
    from restix.ticket_listings
    where event_id = ${eventId} and ticket_type_id = ${ticketTypeId} and seller_id <> ${viewerId}
      and status = 'active' and expires_at > now()`);
  if (!row || row.n < 2 || row.lo === null || row.mid === null || row.hi === null) return null;
  return { count: row.n, minPaise: row.lo, medianPaise: row.mid, maxPaise: row.hi };
}

export interface PriceCheck { ticketTypeId: string; live: number; lowestPaise: number | null; typicalPaise: number | null }

/**
 * For each ticket type of an event: how many are up, the lowest asking price and the usual one (the median), from
 * the listings this viewer may see. Totals only, never who. The face value is on the ticket type itself.
 */
export async function priceCheck(viewerId: string, eventId: string): Promise<PriceCheck[]> {
  return asUser(viewerId, (tx) => tx<PriceCheck[]>`
    select ticket_type_id, count(*)::int as live, min(asking_price_paise)::int as lowest_paise,
           percentile_cont(0.5) within group (order by asking_price_paise)::int as typical_paise
    from restix.ticket_listings
    where event_id = ${eventId} and status = 'active' and expires_at > now()
    group by ticket_type_id`);
}

/** A seller's track record, as aggregates only (see restix.seller_stats). */
export async function sellerStats(viewerId: string, sellerId: string): Promise<SellerStats> {
  const [row] = await asUser(viewerId, (tx) => tx<{ handovers: number | null; replies: number | null; medianReplyMinutes: number | null }[]>`
    select handovers, replies, median_reply_minutes from restix.seller_stats(${sellerId})`);
  const replies = row?.replies ?? 0;
  return { handovers: row?.handovers ?? 0, replies, medianReplyMinutes: replies >= 5 ? row?.medianReplyMinutes ?? null : null };
}

/** Everything one person has on sale that the viewer can see (RLS), soonest event first: their stall. */
export async function stallOf(viewerId: string, sellerId: string): Promise<ListingCard[]> {
  return asUser(viewerId, (tx) => tx<ListingCard[]>`
    select ${CARD_COLUMNS(tx)}, ${MARKET_COLUMNS(tx)}
    from ${CARD_FROM(tx)} ${MARKET_JOIN(tx)}
    where l.seller_id = ${sellerId} and l.status = 'active' and l.expires_at > now()
      and e.status in ('scheduled', 'postponed') and coalesce(e.ends_at, e.starts_at) > now()
    order by e.starts_at, l.asking_price_paise limit 60`);
}

/** Other live listings for the same event, cheapest first, for "more from this event". */
export async function moreFromEvent(viewerId: string, listing: { id: string; eventSlug: string }, limit = 3): Promise<ListingCard[]> {
  const { items } = await searchListings(viewerId, { event: listing.eventSlug, sort: "price_asc" });
  return items.filter((l) => l.id !== listing.id).slice(0, limit);
}
