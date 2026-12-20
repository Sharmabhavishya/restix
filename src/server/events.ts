import "server-only";
import { unstable_cache } from "next/cache";
import type { EventStatus, TicketFormat, TransferPolicy } from "@/lib/listing-rules";
import { asSystem, asUser, type Tx, systemQuery } from "./db";
import { wantsFor } from "./wants";
import type { EntryRule } from "@/lib/entry-rules";

export interface EventSummary {
  id: string;
  slug: string;
  name: string;
  category: string;
  venue: string | null;
  startsAt: Date;
  endsAt: Date | null;
  dateTentative: boolean;
  status: EventStatus;
  transferPolicy: TransferPolicy;
  policySource: string | null;
  isFixture: boolean;
  availableListings: number;
  availableTickets: number;
  lowestPricePaise: number | null;
  /** Cover image version (null without a cover) and its tiny blurred placeholder. */
  coverVersion: number | null;
  coverBlur: string | null;
  /** The default photo someone picked for it (lib/event-photos.ts). */
  photo?: number | null;
  /** Students looking for tickets to it (a count only), and whether the viewer is one of them. */
  wantCount?: number;
  iWant?: boolean;
  /** Short name of the college that runs the event, when it isn't the viewer's own college. */
  hostCollege?: string | null;
}

export type EventAudience = "college" | "all" | "selected";

export interface TicketType {
  id: string;
  name: string;
  faceValuePaise: number | null;
}

export interface EventDetail extends EventSummary {
  description: string | null;
  /** Who can see the event and buy tickets for it, and (for "selected") the invited colleges. */
  audience: EventAudience;
  audienceColleges: string[];
  /** The kind of ticket the whole event uses, when the event says. */
  ticketFormat: TicketFormat | null;
  policyUpdatedAt: Date | null;
  entryRule: EntryRule;
  entryNote: string | null;
  ticketTypes: TicketType[];
}

// A listing is "available" when its stored status is active, it has not expired, and its
// event is still ahead and not cancelled. The same predicate is used everywhere.
export const available = (tx: Tx) => tx`l.status = 'active' and l.expires_at > now()
  and e.status in ('scheduled', 'postponed') and coalesce(e.ends_at, e.starts_at) > now()`;

// Students only ever see events whose organisers allow resale (at any price or at face value).
// The rest stay in the moderators' views until someone confirms the rules.
const resaleOk = (tx: Tx) => tx`e.transfer_policy in ('allowed', 'face_value_only')`;

/** Upcoming events the student can see (own college, and events open to it) with live availability. */
export async function listUpcomingEvents(viewerId: string, opts: { includePast?: boolean } = {}): Promise<EventSummary[]> {
  return asUser(viewerId, async (tx) => withWants(tx, viewerId, await tx<EventSummary[]>`
    select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
           e.policy_source, e.is_fixture, e.photo, c.version as cover_version, c.blur as cover_blur,
           count(l.id)::int as available_listings,
           coalesce(sum(l.quantity), 0)::int as available_tickets,
           min(l.asking_price_paise)::int as lowest_price_paise,
           (case when e.college_id = restix.my_college_id() then null else (select hc.short_name from restix.colleges hc where hc.id = e.college_id) end) as host_college
    from restix.events e
    left join restix.event_covers c on c.event_id = e.id
    left join restix.ticket_listings l on l.event_id = e.id and ${available(tx)}
    -- Which events: the events read policy (own college, plus events open to it).
    where ${resaleOk(tx)}
      and (${opts.includePast ?? false} or coalesce(e.ends_at, e.starts_at) > now())
    group by e.id, c.event_id
    order by e.starts_at`));
}

async function withWants<T extends { id: string; wantCount?: number; iWant?: boolean }>(tx: Tx, viewerId: string, events: T[]): Promise<T[]> {
  const { counts, mine } = await wantsFor(tx, viewerId, events.map((e) => e.id));
  for (const e of events) {
    e.wantCount = counts.get(e.id) ?? 0;
    e.iWant = mine.has(e.id);
  }
  return events;
}

/**
 * The public landing page's view of every college: upcoming events and how many tickets are
 * available, with no listing, seller or student data. Runs with system privileges, so it
 * selects only these aggregate columns.
 */
async function publicUpcomingEventsUncached(): Promise<{ events: (EventSummary & { collegeShortName: string })[]; totalTickets: number }> {
  return asSystem(async (tx) => {
    // Every college's upcoming events, soonest first, each with its college's short name.
    const events = await tx<(EventSummary & { collegeShortName: string })[]>`
      select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
             e.policy_source, e.is_fixture, e.photo, null::int as cover_version, null as cover_blur,
             c.short_name as college_short_name,
             count(l.id)::int as available_listings,
             coalesce(sum(l.quantity), 0)::int as available_tickets,
             min(l.asking_price_paise)::int as lowest_price_paise
      from restix.events e
      join restix.colleges c on c.id = e.college_id
      left join restix.ticket_listings l on l.event_id = e.id and ${available(tx)}
      where coalesce(e.ends_at, e.starts_at) > now()
        and e.status <> 'cancelled' and ${resaleOk(tx)}
      group by e.id, c.short_name
      order by e.starts_at
      limit 8`;
    // The headline count covers every upcoming event, not just the eight rows shown. Sample events
    // keep their label in the rows and stay out of the number.
    const [{ totalTickets }] = await tx<{ totalTickets: number }[]>`
      select coalesce(sum(l.quantity), 0)::int as total_tickets
      from restix.ticket_listings l
      join restix.events e on e.id = l.event_id
      where coalesce(e.ends_at, e.starts_at) > now()
        and e.status <> 'cancelled' and not e.is_fixture and ${resaleOk(tx)} and ${available(tx)}`;
    return { events, totalTickets };
  });
}

export interface PublicCollege {
  slug: string;
  name: string;
  shortName: string;
  /** The email domains (a family covers the addresses under it too). */
  domains: { domain: string; includeSubdomains: boolean }[];
}

/**
 * The colleges students can sign in from, for the public sign-in and landing pages: a college
 * counts when at least one of its domains is on ALLOWED_EMAIL_DOMAINS. Public reference data
 * (names and domains only, no student data), read with system privileges because these pages
 * are shown signed out, like the landing page's counts.
 */
export async function publicColleges(isAllowedDomain: (domain: string) => boolean): Promise<PublicCollege[]> {
  const rows = await collegeRows();
  return groupColleges(rows, isAllowedDomain);
}

type CollegeRow = { slug: string; name: string; shortName: string; domain: string; includeSubdomains: boolean };

async function collegeRowsUncached(): Promise<CollegeRow[]> {
  return systemQuery((sql) => sql<{ slug: string; name: string; shortName: string; domain: string; includeSubdomains: boolean }[]>`
    select c.slug, c.name, c.short_name, d.domain, d.include_subdomains
    from restix.colleges c join restix.college_email_domains d on d.college_id = c.id
    order by c.name, d.domain`);
}

function groupColleges(rows: CollegeRow[], isAllowedDomain: (domain: string) => boolean): PublicCollege[] {
  const bySlug = new Map<string, PublicCollege>();
  for (const r of rows) {
    if (!isAllowedDomain(r.domain)) continue;
    const c = bySlug.get(r.slug) ?? { slug: r.slug, name: r.name, shortName: r.shortName, domains: [] };
    c.domains.push({ domain: r.domain, includeSubdomains: r.includeSubdomains });
    bySlug.set(r.slug, c);
  }
  return [...bySlug.values()].sort((a, b) => a.shortName.localeCompare(b.shortName, "en"));
}

/**
 * One upcoming event for its public share page and link-preview card: the event's own details and
 * how many tickets are up, with no listing, seller or student data. Sample events are never shown.
 * Runs with system privileges (like the landing page), so it selects only these aggregate columns.
 */
async function publicEventBySlugUncached(slug: string): Promise<(EventSummary & { collegeId: string; collegeShortName: string; audience: EventAudience }) | null> {
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) return null;
  return asSystem(async (tx) => {
    const [event] = await tx<(EventSummary & { collegeId: string; collegeShortName: string; audience: EventAudience })[]>`
      select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
             e.policy_source, e.is_fixture, e.photo, null::int as cover_version, null as cover_blur,
             e.college_id, e.audience, (select c.short_name from restix.colleges c where c.id = e.college_id) as college_short_name,
             count(l.id)::int as available_listings,
             coalesce(sum(l.quantity), 0)::int as available_tickets,
             min(l.asking_price_paise)::int as lowest_price_paise
      from restix.events e
      left join restix.ticket_listings l on l.event_id = e.id and ${available(tx)}
      where e.slug = ${slug} and not e.is_fixture and coalesce(e.ends_at, e.starts_at) > now()
        and e.status <> 'cancelled' and ${resaleOk(tx)}
      group by e.id
      order by e.starts_at
      limit 1`;
    return event ?? null;
  });
}

export async function getEventBySlug(viewerId: string, slug: string): Promise<EventDetail | null> {
  return asUser(viewerId, async (tx) => {
    const [event] = await tx<EventDetail[]>`
      select e.id, e.slug, e.name, e.category, e.venue, e.description, e.starts_at, e.ends_at, e.date_tentative, e.status,
             e.transfer_policy, e.policy_source, e.policy_updated_at, e.is_fixture, e.photo, e.ticket_format, e.entry_rule, e.entry_note,
             (select version from restix.event_covers c where c.event_id = e.id) as cover_version,
             (select blur from restix.event_covers c where c.event_id = e.id) as cover_blur,
             (select count(*)::int from restix.ticket_listings l where l.event_id = e.id and ${available(tx)}) as available_listings,
             (select coalesce(sum(l.quantity), 0)::int from restix.ticket_listings l where l.event_id = e.id and ${available(tx)}) as available_tickets,
             (select min(l.asking_price_paise)::int from restix.ticket_listings l where l.event_id = e.id and ${available(tx)}) as lowest_price_paise,
             (case when e.college_id = restix.my_college_id() then null else (select hc.short_name from restix.colleges hc where hc.id = e.college_id) end) as host_college,
             e.audience,
             coalesce((select array_agg(ac.short_name order by ac.short_name) from restix.event_audience_colleges a
                       join restix.colleges ac on ac.id = a.college_id where a.event_id = e.id), '{}') as audience_colleges
      from restix.events e
      -- Slugs are unique across colleges; the events read policy decides who can see it.
      where e.slug = ${slug}`;
    if (!event) return null;
    await withWants(tx, viewerId, [event]);
    event.ticketTypes = await tx<TicketType[]>`
      select id, name, face_value_paise from restix.ticket_types where event_id = ${event.id} order by sort_order, name`;
    return event;
  });
}

/**
 * Events a seller can currently list for, with their ticket types (for the listing form). `include`
 * keeps one more event in the list, so a listing made before its rules changed stays editable.
 */
export type ListableEvent = EventSummary & {
  ticketTypes: TicketType[];
  ticketFormat: TicketFormat | null;
  /** Colleges whose students can see this event: the choices for a listing college filter. Only one means no choice. */
  buyerColleges: { id: string; shortName: string }[];
};

export async function listableEvents(viewerId: string, include?: string): Promise<ListableEvent[]> {
  return asUser(viewerId, async (tx) => {
    const events = await tx<(ListableEvent & { audience: string; collegeId: string })[]>`
      select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
             e.policy_source, e.is_fixture, e.photo, e.ticket_format, e.audience, e.college_id,
             0 as available_listings, 0 as available_tickets, null as lowest_price_paise,
             (select ec.version from restix.event_covers ec where ec.event_id = e.id) as cover_version, null as cover_blur,
             (case when e.college_id = restix.my_college_id() then null else (select hc.short_name from restix.colleges hc where hc.id = e.college_id) end) as host_college
      from restix.events e
      where coalesce(e.ends_at, e.starts_at) > now()
        and ((e.status in ('scheduled', 'postponed') and ${resaleOk(tx)}) or e.id = ${include ?? null}::uuid)
      order by e.starts_at limit 200`;
    if (!events.length) return [];
    const types = await tx<(TicketType & { eventId: string })[]>`
      select id, event_id, name, face_value_paise from restix.ticket_types
      where event_id = any(${events.map((e) => e.id)}::uuid[]) order by sort_order, name`;
    for (const e of events) e.ticketTypes = types.filter((t) => t.eventId === e.id);
    // Avoid Cartesian join for audience='all' events: fetch all colleges once and only query selected rows.
    const allColleges = events.some((e) => e.audience === "all")
      ? await tx<{ id: string; shortName: string }[]>`select id, short_name from restix.colleges order by short_name`
      : [];
    const selectedIds = events.filter((e) => e.audience === "selected").map((e) => e.id);
    const selected = selectedIds.length
      ? await tx<{ eventId: string; id: string; shortName: string }[]>`
          select e.id as event_id, c.id, c.short_name
          from restix.events e
          join restix.colleges c on c.id = e.college_id
            or exists (select 1 from restix.event_audience_colleges a where a.event_id = e.id and a.college_id = c.id)
          where e.id = any(${selectedIds}::uuid[])
          order by c.short_name`
      : [];
    const hostIds = [...new Set(events.filter((e) => e.audience === "college").map((e) => e.collegeId))];
    const hosts = hostIds.length
      ? new Map((await tx<{ id: string; shortName: string }[]>`select id, short_name from restix.colleges where id = any(${hostIds}::uuid[])`).map((c) => [c.id, c]))
      : new Map<string, { id: string; shortName: string }>();
    for (const e of events) {
      if (e.audience === "all") e.buyerColleges = allColleges;
      else if (e.audience === "selected") e.buyerColleges = selected.filter((a) => a.eventId === e.id).map(({ id, shortName }) => ({ id, shortName }));
      else { const h = hosts.get(e.collegeId); e.buyerColleges = h ? [h] : []; }
    }
    return withWants(tx, viewerId, events);
  });
}


/** Just the next event, for the sidebar on every page (one row, no extras). */
export async function nextUpEvent(viewerId: string): Promise<EventSummary | null> {
  const [row] = await asUser(viewerId, (tx) => tx<EventSummary[]>`
    select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
           e.policy_source, e.is_fixture, e.photo, null::int as cover_version, null as cover_blur, 0 as available_listings,
           (select coalesce(sum(l.quantity), 0)::int from restix.ticket_listings l where l.event_id = e.id and ${available(tx)}) as available_tickets,
           null as lowest_price_paise
    from restix.events e
    where ${resaleOk(tx)}
      and e.status in ('scheduled', 'postponed') and coalesce(e.ends_at, e.starts_at) > now()
    order by e.starts_at
    limit 1`);
  return row ?? null;
}

/** Upcoming events as plain options, for filter menus. */
export async function eventOptions(viewerId: string): Promise<{ id: string; slug: string; name: string }[]> {
  return asUser(viewerId, (tx) => eventOptionsIn(tx));
}

/** The same, inside a caller's transaction (the /tickets page runs its queries in one). */
export function eventOptionsIn(tx: Tx): Promise<{ id: string; slug: string; name: string }[]> {
  return tx<{ id: string; slug: string; name: string }[]>`
    select e.id, e.slug, e.name from restix.events e
    where ${resaleOk(tx)} and coalesce(e.ends_at, e.starts_at) > now()
    order by e.starts_at`;
}

/** Every college except the viewer's own, for the "who can buy" choices on the event form. */
export async function otherColleges(viewerId: string, hostId?: string): Promise<{ id: string; shortName: string; name: string }[]> {
  return asUser(viewerId, (tx) => tx<{ id: string; shortName: string; name: string }[]>`
    select id, short_name, name from restix.colleges where id is distinct from ${hostId ?? null}::uuid and (${hostId !== undefined} or id is distinct from restix.my_college_id())
    order by short_name`);
}

// ---------------------------------------------------------------------------
// Public pages, cached (load test, 15 Dec 2026)
// ---------------------------------------------------------------------------
// The landing page, the sign-in page and shared event pages show the same thing to every visitor,
// and on launch day they get most of the traffic. They are served from Next.js' data cache (on
// Vercel, shared by all instances) instead of querying Postgres for every visit. Saving an event
// clears PUBLIC_EVENTS_TAG straight away (admin actions); listing counts may be up to 30 s old.
// The cache stores JSON, so dates travel as ISO strings and are turned back into Dates here.
// Outside a Next.js request (tests, scripts) there is no cache, and the query runs directly.

export const PUBLIC_EVENTS_TAG = "public-events";

type Revivable = { startsAt: Date | string; endsAt: Date | string | null };
function reviveDates<T extends Revivable>(e: T): T {
  return { ...e, startsAt: new Date(e.startsAt), endsAt: e.endsAt === null ? null : new Date(e.endsAt) };
}

async function viaCache<T>(cached: () => Promise<T>, direct: () => Promise<T>): Promise<T> {
  try {
    return await cached();
  } catch (err) {
    // unstable_cache needs Next.js' incremental cache; without it (tests, scripts) run directly.
    if (err instanceof Error && /incrementalCache|static generation store|outside a request/i.test(err.message)) return direct();
    throw err;
  }
}

const upcomingCached = unstable_cache(publicUpcomingEventsUncached, ["public-upcoming-events-v1"], { revalidate: 30, tags: [PUBLIC_EVENTS_TAG] });
export async function publicUpcomingEvents(): Promise<Awaited<ReturnType<typeof publicUpcomingEventsUncached>>> {
  const data = await viaCache(upcomingCached, publicUpcomingEventsUncached);
  return { ...data, events: data.events.map(reviveDates) };
}

const eventBySlugCached = unstable_cache(publicEventBySlugUncached, ["public-event-by-slug-v1"], { revalidate: 60, tags: [PUBLIC_EVENTS_TAG] });
export async function publicEventBySlug(slug: string): Promise<Awaited<ReturnType<typeof publicEventBySlugUncached>>> {
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) return null;
  const event = await viaCache(() => eventBySlugCached(slug), () => publicEventBySlugUncached(slug));
  return event ? reviveDates(event) : null;
}

const collegeRows = () => viaCache(collegeRowsCached, collegeRowsUncached);
const collegeRowsCached = unstable_cache(collegeRowsUncached, ["public-college-rows-v1"], { revalidate: 600, tags: [PUBLIC_EVENTS_TAG] });
