import "server-only";
import { asUser, type Tx } from "./db";
import { available, type EventSummary } from "./events";
import { queueCountsIn } from "./moderation";

export interface NavCounts {
  pending: number;
  replies: number;
  offers: number;
}

/**
 * The inbox badge in one round trip. Each subquery must stay identical to its source:
 * pendingInquiryCount (profile.ts), unseenReplies (inquiries.ts), offersWaiting (offers.ts).
 */
export async function navCounts(viewerId: string): Promise<NavCounts> {
  return asUser(viewerId, (tx) => countsIn(tx, viewerId));
}

/**
 * Everything the app shell shows on every signed-in page (inbox badge, next event) in one
 * transaction instead of two. nextUp must stay identical to nextUpEvent (events.ts).
 */
export async function shellData(viewerId: string, moderates = false): Promise<{ counts: NavCounts; nextUp: EventSummary | null; queues: Awaited<ReturnType<typeof queueCountsIn>>[number] | null }> {
  return asUser(viewerId, async (tx) => {
    const waiting = countsIn(tx, viewerId);
    const upcoming = tx<EventSummary[]>`
      select e.id, e.slug, e.name, e.category, e.venue, e.starts_at, e.ends_at, e.date_tentative, e.status, e.transfer_policy,
             e.policy_source, e.is_fixture, null::int as cover_version, null as cover_blur, 0 as available_listings,
             (select coalesce(sum(l.quantity), 0)::int from restix.ticket_listings l where l.event_id = e.id and ${available(tx)}) as available_tickets,
             null as lowest_price_paise
      from restix.events e
      where e.transfer_policy in ('allowed', 'face_value_only')
        and e.status in ('scheduled', 'postponed') and coalesce(e.ends_at, e.starts_at) > now()
      order by e.starts_at
      limit 1`;
    // A moderator's queue counts come in the same transaction: one BEGIN and COMMIT fewer on every page.
    const [counts, [nextUp], queues] = await Promise.all([waiting, upcoming, moderates ? queueCountsIn(tx) : null]);
    return { counts, nextUp: nextUp ?? null, queues: queues?.[0] ?? null };
  });
}

async function countsIn(tx: Tx, viewerId: string): Promise<NavCounts> {
  const [row] = await tx<NavCounts[]>`
    select
      (select count(*)::int from restix.inquiries
        where seller_id = ${viewerId} and status = 'pending'
          -- a request for an event that has been and gone isn't waiting on anyone
          and not exists (select 1 from restix.ticket_listings ol join restix.events oe on oe.id = ol.event_id
                          where ol.id = inquiries.listing_id and oe.starts_at < now() - interval '24 hours')) as pending,
      (select count(*)::int from restix.inquiries
        where buyer_id = ${viewerId} and status in ('accepted', 'declined') and responded_at is not null
          and (buyer_seen_at is null or buyer_seen_at < responded_at)) as replies,
      (select count(*)::int
        from restix.offers o join restix.inquiries i on i.id = o.inquiry_id
        where o.status = 'open' and o.from_user <> ${viewerId}
          and ${viewerId} in (i.buyer_id, i.seller_id) and i.status in ('pending', 'accepted')
          and not (i.status = 'pending' and i.seller_id = ${viewerId})
          and not exists (select 1 from restix.ticket_listings ol join restix.events oe on oe.id = ol.event_id
                          where ol.id = i.listing_id and oe.starts_at < now() - interval '24 hours')) as offers`;
  return { pending: row?.pending ?? 0, replies: row?.replies ?? 0, offers: row?.offers ?? 0 };
}
