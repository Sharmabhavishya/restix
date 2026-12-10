import "server-only";
import { asUser } from "./db";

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
  const [row] = await asUser(viewerId, (tx) => tx<NavCounts[]>`
    select
      (select count(*)::int from restix.inquiries
        where seller_id = ${viewerId} and status = 'pending') as pending,
      (select count(*)::int from restix.inquiries
        where buyer_id = ${viewerId} and status in ('accepted', 'declined') and responded_at is not null
          and (buyer_seen_at is null or buyer_seen_at < responded_at)) as replies,
      (select count(*)::int
        from restix.offers o join restix.inquiries i on i.id = o.inquiry_id
        where o.status = 'open' and o.from_user <> ${viewerId}
          and ${viewerId} in (i.buyer_id, i.seller_id) and i.status in ('pending', 'accepted')
          and not (i.status = 'pending' and i.seller_id = ${viewerId})) as offers`);
  return { pending: row?.pending ?? 0, replies: row?.replies ?? 0, offers: row?.offers ?? 0 };
}
