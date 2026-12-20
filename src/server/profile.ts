import "server-only";
import { asSystem, asUser, pgCode, type Tx } from "./db";

export const NUMBER_TAKEN = "That number is already on another ResTix account. Each number can be on one account only.";
import { allow } from "./rate-limit";

type Result = { ok: true; message?: string } | { ok: false; error: string };

export async function privateProfile(viewerId: string) {
  const [row] = await asUser(viewerId, (tx) => tx<{ email: string; whatsappNumber: string | null; emailAlerts: boolean }[]>`
    select email, whatsapp_number, email_alerts from restix.profile_private where user_id = ${viewerId}`);
  return row ?? null;
}

export async function updateProfile(viewerId: string, input: { whatsapp: string | null; finishOnboarding?: boolean }): Promise<Result> {
  if (!(await allow("profile", viewerId))) return { ok: false, error: "Too many changes in a short time. Try again later." };
  try {
    await asUser(viewerId, async (tx) => {
      await tx`update restix.profile_private set whatsapp_number = ${input.whatsapp} where user_id = ${viewerId}`;
    });
    if (input.finishOnboarding) {
      // onboarded_at is not client-writable; the server stamps it once the person has accepted the rules.
      await asSystem((tx) => tx`update restix.profiles set onboarded_at = coalesce(onboarded_at, now()) where id = ${viewerId}`);
    }
    return { ok: true, message: "saved" };
  } catch (err) {
    if (pgCode(err) === "RX003") return { ok: false, error: NUMBER_TAKEN };
    console.error("profile update failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "Your changes weren't saved because of a server error. Try again." };
  }
}

export async function setEmailAlerts(viewerId: string, on: boolean): Promise<{ ok: boolean; error?: string }> {
  if (!(await allow("profile", viewerId))) return { ok: false, error: "Too many changes in a short time. Try again later." };
  await asUser(viewerId, (tx) => tx`update restix.profile_private set email_alerts = ${on} where user_id = ${viewerId}`);
  return { ok: true };
}

/** Removes the account's rows and, where allowed, its sign-in. The caller has checked that it may go. */
export async function eraseAccount(tx: Tx, userId: string): Promise<void> {
  await tx`delete from restix.profiles where id = ${userId}`;
  // Removes the sign-in identity too where the database role is allowed to (local dev, and
  // Supabase projects where `postgres` may write auth.users). Otherwise only the identity
  // record remains in Supabase Auth; see docs/DEPLOYMENT.md for the admin clean-up step.
  // postgres.js savepoint (a raw SAVEPOINT + catch doesn't recover with this driver: the error still
  // aborts the transaction, as a probe showed on 11 Dec 2026).
  try {
    await tx.savepoint(async (sp) => { await sp`delete from auth.users where id = ${userId}`; });
  } catch {
    // Not allowed here: the identity record stays in Supabase Auth (see docs/DEPLOYMENT.md).
  }
}

/**
 * Closes the account. Nothing is deleted: the person is signed out and can't sign in again, their tickets come down,
 * open requests close and emails stop, but every record stays for the people who run ResTix, who answer for what
 * happens on it (they can reopen it, or erase it for good: owner.ts). Closing can't be used to dodge a decision,
 * because nothing is removed.
 */
export async function deleteAccount(viewerId: string): Promise<Result> {
  // The college's only admin can't leave: nobody would be left to run it. Whoever runs the whole site can't either.
  const [who] = await asSystem((tx) => tx<{ exists: boolean; soleAdmin: boolean; platform: boolean }[]>`
    select exists (select 1 from restix.profiles where id = ${viewerId} and closed_at is null) as exists,
           exists (select 1 from restix.admin_roles where user_id = ${viewerId} and platform) as platform,
           exists (select 1 from restix.admin_roles where user_id = ${viewerId} and role = 'admin')
       and not exists (
         select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
         where r.role = 'admin' and r.user_id <> ${viewerId}
           and p.status = 'active' and p.closed_at is null
           and p.college_id = (select college_id from restix.profiles where id = ${viewerId})) as sole_admin`);
  if (!who?.exists) return { ok: false, error: "Account not found." };
  if (who.platform) return { ok: false, error: "You run ResTix, so this account can't be closed from here." };
  if (who.soleAdmin) return { ok: false, error: "You're the only admin, so this account can't be deleted." };
  try {
    await asSystem(async (tx) => {
      await tx`update restix.profiles set closed_at = now(), status = 'suspended', status_reason = 'Closed by the account owner' where id = ${viewerId}`;
      await tx`update restix.ticket_listings set status = 'removed', status_reason = 'The seller closed their account', version = version + 1
               where seller_id = ${viewerId} and status in ('draft', 'active', 'paused', 'pending_review')`;
      await tx`update restix.inquiries set status = 'closed' where (buyer_id = ${viewerId} or seller_id = ${viewerId}) and status in ('pending', 'accepted')`;
      await tx`update restix.profile_private set email_alerts = false where user_id = ${viewerId}`;
      await tx`insert into restix.moderation_actions (actor_id, action, reason, user_id) values (${viewerId}, 'close_account', 'Closed by the account owner', ${viewerId})`;
    });
    return { ok: true };
  } catch (err) {
    console.error("closing an account failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "Your account wasn't closed because of a server error. Nothing changed; try again." };
  }
}

export async function profileSummary(viewerId: string) {
  const [row] = await asUser(viewerId, (tx) => tx<{ listings: number; activeListings: number; sold: number; inquiriesSent: number; inquiriesReceived: number }[]>`
    select (select count(*)::int from restix.ticket_listings where seller_id = ${viewerId}) as listings,
           (select count(*)::int from restix.ticket_listings where seller_id = ${viewerId} and status = 'active' and expires_at > now()) as active_listings,
           (select count(*)::int from restix.ticket_listings where seller_id = ${viewerId} and status = 'sold') as sold,
           (select count(*)::int from restix.inquiries where buyer_id = ${viewerId}) as inquiries_sent,
           (select count(*)::int from restix.inquiries where seller_id = ${viewerId}) as inquiries_received`);
  return row;
}

export async function pendingInquiryCount(viewerId: string): Promise<number> {
  const [row] = await asUser(viewerId, (tx) => tx<{ n: number }[]>`
    select count(*)::int as n from restix.inquiries where seller_id = ${viewerId} and status = 'pending'
          and not exists (select 1 from restix.ticket_listings ol join restix.events oe on oe.id = ol.event_id
                          where ol.id = inquiries.listing_id and oe.starts_at < now() - interval '24 hours')`);
  return row?.n ?? 0;
}
