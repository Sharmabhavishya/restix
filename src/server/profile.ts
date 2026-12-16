import "server-only";
import { asSystem, asUser, type Tx } from "./db";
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
 * Deletes the account and everything that belongs to it: profile, private details, listings,
 * conversations and outcome confirmations. Reports the person filed stay (without their name)
 * so moderation history is not lost; the moderation log keeps entries with the account unlinked.
 */
export async function deleteAccount(viewerId: string): Promise<Result> {
  const [profile] = await asSystem((tx) => tx<{ status: string }[]>`select status from restix.profiles where id = ${viewerId}`);
  if (!profile) return { ok: false, error: "Account not found." };
  const [{ openReports }] = await asSystem((tx) => tx<{ openReports: number }[]>`
    select count(*)::int as open_reports from restix.reports
    where reported_user_id = ${viewerId} and status in ('open', 'in_review')`);
  if (openReports > 0) {
    return { ok: false, error: "There's an open report about your account, so it can't be deleted until a moderator has reviewed it." };
  }
  // The college's only admin can't leave: nobody would be left to run it.
  const [{ soleAdmin }] = await asSystem((tx) => tx<{ soleAdmin: boolean }[]>`
    select exists (select 1 from restix.admin_roles where user_id = ${viewerId} and role = 'admin')
       and not exists (
         select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
         where r.role = 'admin' and r.user_id <> ${viewerId}
           and p.college_id = (select college_id from restix.profiles where id = ${viewerId})) as sole_admin`);
  if (soleAdmin) return { ok: false, error: "You're the only admin, so this account can't be deleted." };
  // Recent handovers and removals stay on record for a while, so the other person can still report
  // and a moderator can still see the history. After that the account can go.
  const [{ onRecord }] = await asSystem((tx) => tx<{ onRecord: boolean }[]>`
    select exists (select 1 from restix.inquiries i
                   where (i.buyer_id = ${viewerId} or i.seller_id = ${viewerId}) and i.status in ('accepted', 'closed')
                     and (i.seller_whatsapp is not null or i.seller_contact_shared is not null)
                     and i.responded_at > now() - interval '60 days')
        or exists (select 1 from restix.ticket_listings l
                   where l.seller_id = ${viewerId} and l.status = 'removed' and l.updated_at > now() - interval '90 days') as on_record`);
  if (onRecord) {
    return {
      ok: false,
      error: "You agreed a handover in the last 60 days, or had a listing removed in the last 90, so the account can't be deleted yet. Those records stay so the other person can still report a problem. Try again after that.",
    };
  }
  if (profile.status !== "active") {
    return {
      ok: false,
      error: "Accounts under a moderation restriction can't be deleted from here, so a decision can't be dodged by re-joining. Send an appeal from this page first.",
    };
  }
  try {
    await asSystem(async (tx) => {
      await eraseAccount(tx, viewerId);
    });
    return { ok: true };
  } catch (err) {
    console.error("account deletion failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "Your account wasn't deleted because of a server error. Nothing was removed; try again." };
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
