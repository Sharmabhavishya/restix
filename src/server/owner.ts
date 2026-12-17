import "server-only";
import { asSystem, pgCode, PG, type Tx } from "./db";
import { eraseAccount } from "./profile";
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
export async function editStudent(ownerId: string, input: { userId: string; collegeId: string; clearNumber: boolean; reason: string }): Promise<Result> {
  return asOwner(ownerId, async (tx) => {
    const [p] = await tx<{ collegeId: string }[]>`select college_id from restix.profiles where id = ${input.userId} for update`;
    if (!p) return { ok: false, error: "Account not found." };
    const [college] = await tx<{ shortName: string }[]>`select short_name from restix.colleges where id = ${input.collegeId}`;
    if (!college) return { ok: false, error: "Pick a college from the list." };
    const moves = p.collegeId !== input.collegeId;
    if (!moves && !input.clearNumber) return { ok: false, error: "Nothing to change. Pick another college or tick the box." };
    if (moves) await tx`update restix.profiles set college_id = ${input.collegeId} where id = ${input.userId}`;
    if (input.clearNumber) await tx`update restix.profile_private set whatsapp_number = null where user_id = ${input.userId}`;
    await audit(tx, ownerId, { action: "edit_user", reason: input.reason, userId: input.userId, metadata: { movedTo: moves ? college.shortName : null, numberCleared: input.clearNumber } });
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

/** Every college, for the owner's lists. */
export async function everyCollege(): Promise<{ id: string; shortName: string }[]> {
  return asSystem((tx) => tx<{ id: string; shortName: string }[]>`select id, short_name from restix.colleges order by short_name`);
}
