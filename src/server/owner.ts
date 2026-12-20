import "server-only";
import { asSystem, pgCode, PG, type Tx, systemQuery } from "./db";
import { eraseAccount, NUMBER_TAKEN } from "./profile";
import { normalizeWhatsapp } from "@/lib/phone";
import { audit } from "./moderation";
import { allow } from "./rate-limit";
import { forgetSiteSettings, siteSettings, type SiteSettings } from "./site-settings";

// What only the person who runs ResTix can do (admin_roles.platform): site switches, changing or deleting
// anyone's ticket, stopping a deal, moving and deleting accounts.
//
// Uses asSystem on purpose: no signed-in role has these rights, so nobody else can reach them even with a bug in a
// policy. asOwner() checks the caller in the same transaction, and every change is written to the audit log with it.

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function asOwner(ownerId: string, fn: (tx: Tx) => Promise<Result>): Promise<Result> {
  if (!(await allow("moderation", ownerId))) return { ok: false, error: "Too many moderation actions in a short time." };
  try {
    return await asSystem(async (tx) => {
      const [me] = await tx`select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
        where r.user_id = ${ownerId} and r.role = 'admin' and r.platform and p.status = 'active'`;
      return me ? fn(tx) : { ok: false, error: "Only the person who runs ResTix can do that." };
    });
  } catch (err) {
    if (pgCode(err) === "RX003") return { ok: false, error: NUMBER_TAKEN };
    if (pgCode(err) === PG.checkViolation) return { ok: false, error: "That breaks a rule of this event or ticket (a price cap or a closed event), so nothing was changed." };
    console.error("owner action failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "That didn't work because of a server error. Nothing was changed." };
  }
}

export async function saveSiteSettings(ownerId: string, next: SiteSettings): Promise<Result> {
  const before = await siteSettings();
  const result = await asOwner(ownerId, async (tx) => {
    await tx`update restix.site_settings set selling_on = ${next.sellingOn}, requests_on = ${next.requestsOn}, joining_on = ${next.joiningOn},
               emails_on = ${next.emailsOn}, notice = ${next.notice}, updated_at = now(), updated_by = ${ownerId}`;
    await audit(tx, ownerId, { action: "site_settings", reason: "Changed the site controls", metadata: { from: before, to: next } });
    return { ok: true, message: "Saved. Everyone sees it within ten seconds." };
  });
  forgetSiteSettings();
  return result;
}

/** Changes the price or the number of tickets on anyone's listing. The seller sees the reason on the ticket. */
export async function editListing(ownerId: string, input: { listingId: string; pricePaise: number; quantity: number; clearNotes: boolean; reason: string }): Promise<Result> {
  return asOwner(ownerId, async (tx) => {
    const [l] = await tx<{ sellerId: string; pricePaise: number; quantity: number; status: string; bulk: number | null }[]>`
      select seller_id, asking_price_paise as price_paise, quantity, status, bulk_price_paise as bulk from restix.ticket_listings where id = ${input.listingId} for update`;
    if (!l) return { ok: false, error: "Listing not found." };
    if (!["active", "paused", "pending_review", "draft"].includes(l.status)) return { ok: false, error: "This ticket is closed. Restore it first." };
    const [{ promised }] = await tx<{ promised: number }[]>`
      select coalesce(sum(a.quantity_requested), 0)::int as promised from restix.inquiries a
      where a.listing_id = ${input.listingId} and a.status = 'accepted'
        and not exists (select 1 from restix.transaction_confirmations c
                         where c.inquiry_id = a.id and c.user_id = ${l.sellerId}
                           and (c.outcome in ('not_completed', 'disputed') or c.stock_released))`;
    if (input.quantity < promised) {
      return { ok: false, error: `${promised} ${promised === 1 ? "ticket is" : "tickets are"} already promised in open deals. Stop a deal first or set quantity to at least ${promised}.` };
    }
    // The group price was set against the old price and number, so it goes rather than end up higher than one ticket.
    await tx`update restix.ticket_listings set asking_price_paise = ${input.pricePaise}, quantity = ${input.quantity},
               bulk_min_quantity = null, bulk_price_paise = null, seller_notes = case when ${input.clearNotes} then null else seller_notes end,
               status_reason = ${`Changed by ResTix: ${input.reason}`.slice(0, 500)}, version = version + 1 where id = ${input.listingId}`;
    await audit(tx, ownerId, { action: "edit_listing", reason: input.reason, listingId: input.listingId, userId: l.sellerId,
      metadata: { price: [l.pricePaise, input.pricePaise], quantity: [l.quantity, input.quantity], notesCleared: input.clearNotes } });
    return { ok: true, message: "Changed. The seller sees your reason on the ticket." };
  });
}

/** Deletes a listing with its requests and offers. Removing it is the gentler way: that can be undone. */
export async function deleteListing(ownerId: string, input: { listingId: string; reason: string }): Promise<Result> {
  return asOwner(ownerId, async (tx) => {
    const [l] = await tx<{ sellerId: string; event: string }[]>`
      select l.seller_id, e.name as event from restix.ticket_listings l join restix.events e on e.id = l.event_id where l.id = ${input.listingId} for update of l`;
    if (!l) return { ok: false, error: "Listing not found." };
    await audit(tx, ownerId, { action: "delete_listing", reason: input.reason, listingId: input.listingId, userId: l.sellerId, metadata: { event: l.event } });
    await tx`delete from restix.ticket_listings where id = ${input.listingId}`;
    return { ok: true, message: "Deleted for good." };
  });
}

/** Stops a request or a deal between two people. */
export async function closeDeal(ownerId: string, input: { inquiryId: string; reason: string }): Promise<Result> {
  return asOwner(ownerId, async (tx) => {
    const [i] = await tx<{ status: string; listingId: string; sellerId: string }[]>`select status, listing_id, seller_id from restix.inquiries where id = ${input.inquiryId} for update`;
    if (!i) return { ok: false, error: "That request no longer exists." };
    if (!["pending", "accepted"].includes(i.status)) return { ok: false, error: "It's already closed." };
    await tx`update restix.inquiries set status = 'closed' where id = ${input.inquiryId}`;
    await audit(tx, ownerId, { action: "close_deal", reason: input.reason, listingId: i.listingId, userId: i.sellerId, metadata: { inquiryId: input.inquiryId, from: i.status } });
    return { ok: true, message: "Stopped. Both people see it as closed." };
  });
}

/** Moves someone to another college, or takes the WhatsApp number off their account. */
/**
 * Changes anyone's name, WhatsApp number or college. A name set here stays when they sign in again. An empty number removes it. The one-number rule still holds:
 * a number already on another account is refused. The audit log says what changed, not the old or new values.
 */
export async function editStudent(ownerId: string, input: { userId: string; collegeId: string; name: string; number: string; reason: string }): Promise<Result> {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return { ok: false, error: "A name needs 2 to 40 characters." };
  const number = input.number.trim() === "" ? null : normalizeWhatsapp(input.number);
  if (input.number.trim() !== "" && !number) return { ok: false, error: "That isn't a phone number. Use 10 digits, or + and the country code." };
  return asOwner(ownerId, async (tx) => {
    const [p] = await tx<{ collegeId: string; displayName: string; whatsappNumber: string | null }[]>`
      select p.college_id, p.display_name, pp.whatsapp_number from restix.profiles p
      left join restix.profile_private pp on pp.user_id = p.id where p.id = ${input.userId} for update of p`;
    if (!p) return { ok: false, error: "Account not found." };
    const [college] = await tx<{ shortName: string }[]>`select short_name from restix.colleges where id = ${input.collegeId}`;
    if (!college) return { ok: false, error: "Pick a college from the list." };
    const moves = p.collegeId !== input.collegeId, renames = p.displayName !== name, renumbers = p.whatsappNumber !== number;
    if (!moves && !renames && !renumbers) return { ok: false, error: "Nothing to change." };
    if (moves || renames) await tx`update restix.profiles set college_id = ${input.collegeId}, display_name = ${name}, name_by_owner = name_by_owner or ${renames} where id = ${input.userId}`;
    if (renumbers) await tx`update restix.profile_private set whatsapp_number = ${number} where user_id = ${input.userId}`;
    await audit(tx, ownerId, { action: "edit_user", reason: input.reason, userId: input.userId, metadata: { movedTo: moves ? college.shortName : null, renamed: renames, number: renumbers ? (number ? "changed" : "removed") : null } });
    return { ok: true, message: "Saved." };
  });
}

/**
 * Deletes someone's account and everything in it, now. Unlike deleting your own account, an open report or a recent
 * deal doesn't stop it. The name is typed back to confirm; the audit entry keeps the reason, not the name.
 */
export async function deleteStudent(ownerId: string, input: { userId: string; confirmName: string; reason: string }): Promise<Result> {
  if (input.userId === ownerId) return { ok: false, error: "That's your own account. Delete it from your Account page." };
  return asOwner(ownerId, async (tx) => {
    const [target] = await tx<{ displayName: string; platform: boolean }[]>`
      select p.display_name, coalesce(r.platform, false) as platform
      from restix.profiles p left join restix.admin_roles r on r.user_id = p.id where p.id = ${input.userId} for update of p`;
    if (!target) return { ok: false, error: "That account no longer exists." };
    if (target.platform) return { ok: false, error: "This person runs ResTix too. Their role has to go first, from the command line." };
    if (input.confirmName.trim().toLowerCase() !== target.displayName.trim().toLowerCase()) return { ok: false, error: "Type the person's name exactly to confirm." };
    await audit(tx, ownerId, { action: "delete_user", reason: input.reason, userId: input.userId });
    await eraseAccount(tx, input.userId);
    return { ok: true };
  });
}

/** Opens a closed account again. Its tickets stay down; the person puts them back up. */
export async function reopenAccount(ownerId: string, input: { userId: string; reason: string }): Promise<Result> {
  return asOwner(ownerId, async (tx) => {
    const done = await tx`update restix.profiles set closed_at = null, status = 'active', status_reason = null where id = ${input.userId} and closed_at is not null returning id`;
    if (!done.length) return { ok: false, error: "That account isn't closed." };
    await audit(tx, ownerId, { action: "reopen_account", reason: input.reason, userId: input.userId });
    return { ok: true, message: "Open again. They can sign in now." };
  });
}

/** Takes down every ticket on the site and closes open requests. Taken down, not deleted: each can be restored. */
export async function takeDownEverything(ownerId: string, input: { confirm: string; reason: string }): Promise<Result> {
  if (input.confirm.trim().toLowerCase() !== "take down every ticket") return { ok: false, error: 'Type "take down every ticket" to confirm.' };
  return asOwner(ownerId, async (tx) => {
    const closed = await tx`update restix.inquiries set status = 'closed' where status in ('pending', 'accepted') returning id`;
    const down = await tx`update restix.ticket_listings set status = 'removed', status_reason = ${`Taken down by ResTix: ${input.reason}`.slice(0, 500)}, version = version + 1
      where status in ('draft', 'active', 'paused', 'pending_review') returning id`;
    await audit(tx, ownerId, { action: "remove_listing", reason: input.reason, metadata: { everything: true, listings: down.length, requests: closed.length } });
    return { ok: true, message: `${down.length} ${down.length === 1 ? "ticket" : "tickets"} taken down, ${closed.length} ${closed.length === 1 ? "request" : "requests"} closed.` };
  });
}

/** Every college, for the owner's lists. */
export async function everyCollege(): Promise<{ id: string; shortName: string }[]> {
  return systemQuery((sql) => sql<{ id: string; shortName: string }[]>`select id, short_name from restix.colleges order by short_name`);
}

export interface DealSide { id: string; name: string; email: string | null; college: string; whatsapp: string | null; /** The number the other person got to see, if any. */ sharedNumber: string | null }
export interface DealProof {
  id: string; event: string; type: string; listingId: string; quantity: number; status: string; askingPaise: number; agreedPaise: number | null;
  buyer: DealSide; seller: DealSide;
  /** Everything that happened between them, oldest first. */
  steps: { at: Date; by: "buyer" | "seller"; kind: "message" | "reply" | "offer" | "result"; text: string | null; amountPaise: number | null; state: string | null }[];
}

export interface DealSummaryRow {
  id: string;
  status: string;
  event: string;
  type: string;
  quantity: number;
  askingPaise: number;
  agreedPaise: number | null;
  message: string;
  createdAt: Date;
  respondedAt: Date | null;
  buyerId: string;
  buyerName: string;
  buyerEmail: string | null;
  buyerCollege: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string | null;
  sellerCollege: string;
  offerCount: number;
}

/** Platform-wide conversations explorer (owner only). Searches across every college, student, event, phone and message. */
export async function listAllDeals(ownerId: string, opts: { q?: string; status?: string } = {}): Promise<DealSummaryRow[]> {
  return asSystem(async (tx) => {
    const [me] = await tx`select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
      where r.user_id = ${ownerId} and r.role = 'admin' and r.platform and p.status = 'active' and p.closed_at is null`;
    if (!me) return [];
    const q = (opts.q ?? "").trim();
    const pattern = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const disputed = opts.status === "disputed";
    const status = !disputed && opts.status && ["pending", "accepted", "declined", "closed", "withdrawn"].includes(opts.status) ? opts.status : null;
    return tx<DealSummaryRow[]>`
      select i.id, i.status, e.name as event, t.name as type, i.quantity_requested as quantity,
             l.asking_price_paise as asking_paise, i.agreed_price_paise as agreed_paise,
             i.message, i.created_at, i.responded_at,
             i.buyer_id, bp.display_name as buyer_name, bpp.email as buyer_email, bc.short_name as buyer_college,
             i.seller_id, sp.display_name as seller_name, spp.email as seller_email, sc.short_name as seller_college,
             (select count(*)::int from restix.offers o where o.inquiry_id = i.id) as offer_count
      from restix.inquiries i
      join restix.ticket_listings l on l.id = i.listing_id
      join restix.events e on e.id = l.event_id
      join restix.ticket_types t on t.id = l.ticket_type_id
      join restix.profiles bp on bp.id = i.buyer_id join restix.colleges bc on bc.id = bp.college_id
      left join restix.profile_private bpp on bpp.user_id = i.buyer_id
      join restix.profiles sp on sp.id = i.seller_id join restix.colleges sc on sc.id = sp.college_id
      left join restix.profile_private spp on spp.user_id = i.seller_id
      where (${status}::text is null or i.status = ${status})
        and (${!disputed}::boolean or exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.outcome = 'disputed'))
        and (${q === ""}::boolean or (
          e.name ilike ${pattern}
          or bp.display_name ilike ${pattern} or bpp.email ilike ${pattern} or coalesce(bpp.whatsapp_number, '') ilike ${pattern}
          or sp.display_name ilike ${pattern} or spp.email ilike ${pattern} or coalesce(spp.whatsapp_number, '') ilike ${pattern}
          or i.message ilike ${pattern}
        ))
      order by i.created_at desc
      limit 100`;
  });
}

/**
 * One deal with every word in it, as proof of who said what. Owner only. Each look is written to the audit log
 * (once per ten minutes for the same deal), so it can also be shown who read it and when.
 */
export async function dealProof(ownerId: string, inquiryId: string): Promise<DealProof | null> {
  return asSystem(async (tx) => {
    const [me] = await tx`select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
      where r.user_id = ${ownerId} and r.role = 'admin' and r.platform and p.status = 'active'`;
    if (!me) return null;
    const [d] = await tx<{
      id: string; event: string; type: string; listingId: string; quantity: number; status: string; askingPaise: number; agreedPaise: number | null;
      buyerId: string; sellerId: string; message: string; createdAt: Date; reply: string | null; respondedAt: Date | null; buyerNumber: string | null; sellerNumber: string | null;
    }[]>`
      select i.id, e.name as event, t.name as type, l.id as listing_id, i.quantity_requested as quantity, i.status, l.asking_price_paise as asking_paise,
             i.agreed_price_paise as agreed_paise, i.buyer_id, i.seller_id, i.message, i.created_at, i.seller_contact_shared as reply, i.responded_at,
             i.buyer_whatsapp as buyer_number, i.seller_whatsapp as seller_number
      from restix.inquiries i join restix.ticket_listings l on l.id = i.listing_id join restix.events e on e.id = l.event_id
      join restix.ticket_types t on t.id = l.ticket_type_id where i.id = ${inquiryId}`;
    if (!d) return null;
    const people = await tx<{ id: string; name: string; email: string | null; college: string; whatsapp: string | null }[]>`
      select p.id, p.display_name as name, pp.email, c.name as college, pp.whatsapp_number as whatsapp
      from restix.profiles p join restix.colleges c on c.id = p.college_id left join restix.profile_private pp on pp.user_id = p.id
      where p.id in (${d.buyerId}, ${d.sellerId})`;
    const offers = await tx<{ fromUser: string; amountPaise: number; status: string; createdAt: Date }[]>`
      select from_user, amount_paise, status, created_at from restix.offers where inquiry_id = ${inquiryId} order by created_at`;
    const results = await tx<{ party: "buyer" | "seller"; outcome: string; note: string | null; createdAt: Date }[]>`
      select party, outcome, note, created_at from restix.transaction_confirmations where inquiry_id = ${inquiryId} order by created_at`;
    const [seen] = await tx`select 1 from restix.moderation_actions where actor_id = ${ownerId} and action = 'read_deal'
      and metadata->>'inquiryId' = ${inquiryId} and created_at > now() - interval '10 minutes'`;
    if (!seen) await audit(tx, ownerId, { action: "read_deal", reason: "Opened the full conversation", listingId: d.listingId, userId: d.sellerId, metadata: { inquiryId } });

    const side = (id: string, sharedNumber: string | null): DealSide => ({ ...people.find((p) => p.id === id)!, sharedNumber });
    const steps: DealProof["steps"] = [{ at: d.createdAt, by: "buyer", kind: "message", text: d.message, amountPaise: null, state: null }];
    if (d.respondedAt) steps.push({ at: d.respondedAt, by: "seller", kind: "reply", text: d.reply, amountPaise: null, state: null });
    for (const o of offers) steps.push({ at: o.createdAt, by: o.fromUser === d.buyerId ? "buyer" : "seller", kind: "offer", text: null, amountPaise: o.amountPaise, state: o.status });
    for (const r of results) steps.push({ at: r.createdAt, by: r.party, kind: "result", text: r.note, amountPaise: null, state: r.outcome });
    return {
      id: d.id, event: d.event, type: d.type, listingId: d.listingId, quantity: d.quantity, status: d.status, askingPaise: d.askingPaise, agreedPaise: d.agreedPaise,
      buyer: side(d.buyerId, d.buyerNumber), seller: side(d.sellerId, d.sellerNumber),
      steps: steps.sort((a, b) => a.at.getTime() - b.at.getTime()),
    };
  });
}
