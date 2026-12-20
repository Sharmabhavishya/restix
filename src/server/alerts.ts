import "server-only";
import { after } from "next/server";
import { deskMail, offerMail, passedMail, requestMail, signInMail, stillMail, wantedMail, welcomeMail, yesMail, listedMail, afterMail, type MailDeal, type MailEvent } from "@/mail/mails";
import { renderMail, type Mail } from "@/mail/template";
import { asSystem, type Tx } from "./db";
import { env } from "./env";
import { mailOn, sendMail } from "./mail";
import { allow } from "./rate-limit";
import { siteSettings } from "./site-settings";

// Email alerts. Students get them while their switch is on: it starts on for new accounts (except the
// welcome and sign-in emails, which everyone gets); the people running ResTix get the
// things that need a decision. Sending happens after the response, never blocks it and never fails
// an action.
//
// Uses asSystem on purpose: the person causing the alert must not be able to read the other
// person's address, so it is looked up here and never returned.
//
// What an alert may say: first names, the event, the price. Never a phone number, an email address
// or the text of a message, because inboxes are read over shoulders and forwarded.

/** Gmail stops at 500 a day for a personal account; stay under it and keep room for the admin. */
const DAILY_CAP = 400;
/** Keep welcome/sign-in emails tightly capped so launch sign-ups never starve buyer/seller requests and replies. */
const WELCOME_CAP = 50;
const SIGN_IN_CAP = 20;
/** At most one sign-in email per person in 7 days (welcome is separate), conserving Gmail's 400/day budget. */
const SIGN_INS_EACH = 1;

/** Runs once the response is out; outside a request (tests, scripts) it runs straight away. */
async function later(fn: () => Promise<void>): Promise<void> {
  const safe = async () => {
    try { await fn(); } catch (err) { console.error("alert failed", err instanceof Error ? err.message : err); }
  };
  try { after(safe); } catch { await safe(); }
}

// Forty people can want the same ticket: draw it once.
const drawn = new Map<string, Promise<Buffer | null>>();
/** The ticket picture, or null when it can't be drawn: then the email goes out with its words only. */
function art(mail: Mail): Promise<Buffer | null> {
  const key = JSON.stringify({ ...mail.art, event: mail.art.event && { ...mail.art.event, cover: mail.art.event.cover?.length } });
  let p = drawn.get(key);
  if (!p) {
    // Loaded only when an email goes out: the picture tools are heavy, and nearly every page imports this file.
    p = import("@/mail/art").then((m) => m.drawArt(mail.art)).catch((err) => { console.error("mail picture failed", err instanceof Error ? err.message : err); return null; });
    drawn.set(key, p);
    if (drawn.size > 20) drawn.delete(drawn.keys().next().value!);
  }
  return p;
}

/** Where the desk's mail goes: its own address if one is set, else the account that sends everything. */
export const deskAddress = (e: { ADMIN_ALERT_EMAIL?: string; SMTP_USER?: string } = env()) => e.ADMIN_ALERT_EMAIL || e.SMTP_USER;

/** Claims the alert (once per person, kind and ref, under the daily cap), sends it, records how it went. */
async function deliver(to: string, userId: string | null, kind: string, ref: string, mail: Mail, cap = userId ? DAILY_CAP : DAILY_CAP + 60): Promise<boolean> {
  const id = await asSystem(async (tx) => {
    // Serialize daily-cap claims so concurrent launch bursts can't race past Gmail's hard limit.
    await tx`select pg_advisory_xact_lock(747474)`;
    const [{ n }] = await tx<{ n: number }[]>`
      select count(*)::int as n from restix.alert_log where status <> 'failed' and created_at > now() - interval '24 hours'`;
    if (n >= cap) return null;
    const [row] = await tx<{ id: string }[]>`
      insert into restix.alert_log (user_id, kind, ref) values (${userId}, ${kind}, ${ref}) on conflict do nothing returning id`;
    return row?.id ?? null;
  });
  if (!id) return false;
  let error: string | null = null;
  try {
    const picture = await art(mail);
    await sendMail({ to, ...renderMail(mail, { base: env().APP_URL, off: userId ? "/account#alerts" : undefined, withArt: picture !== null }), picture });
  } catch (err) {
    error = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error("mail failed", error);
  }
  await asSystem((tx) => tx`update restix.alert_log set status = ${error ? "failed" : "sent"}, error = ${error} where id = ${id}`);
  return !error;
}

async function toStudent(userId: string, kind: string, ref: string, mail: Mail): Promise<void> {
  if (!(await siteSettings()).emailsOn) return;
  const [who] = await asSystem((tx) => tx<{ email: string }[]>`
    select pp.email from restix.profile_private pp join restix.profiles p on p.id = pp.user_id
    where pp.user_id = ${userId} and pp.email_alerts and p.status = 'active' and p.closed_at is null and p.email_verified_at is not null`);
  if (who) await deliver(who.email, userId, kind, ref, mail);
}

/** Sends a one-off alert to a student after the response goes out (honoring email_alerts, DAILY_CAP, and alert_log). */
export async function alertStudent(userId: string, kind: string, ref: string, mail: Mail): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    await toStudent(userId, kind, ref, mail);
  });
}

/** Tells a person that someone just signed in to their account (tightly capped so Gmail's 400/day stays free for deals). */
export async function alertSignIn(userId: string, isNew: boolean): Promise<void> {
  if (!mailOn()) return;
  const at = new Date();
  await later(async () => {
    if (!(await siteSettings()).emailsOn) return;
    const [who] = await asSystem((tx) => tx<{ email: string }[]>`
      select pp.email from restix.profile_private pp join restix.profiles p on p.id = pp.user_id
      where pp.user_id = ${userId} and p.status = 'active' and p.closed_at is null and p.email_verified_at is not null
        and (select count(*) from restix.alert_log a where a.user_id = p.id and a.kind = 'sign_in' and a.created_at > now() - interval '7 days') < ${SIGN_INS_EACH}`);
    if (who) await deliver(who.email, userId, "sign_in", at.toISOString().slice(0, 16), isNew ? welcomeMail(at) : signInMail(at), isNew ? WELCOME_CAP : SIGN_IN_CAP);
  });
}

/** To the people running ResTix. */
export async function alertAdmin(kind: string, ref: string, mail: Mail): Promise<void> {
  const to = deskAddress();
  if (!mailOn() || !to) return;
  await later(async () => { await deliver(to, null, kind, ref, mail); });
}

// What the picture needs to know about an event.
const EVENT = (tx: Tx) => tx`e.id as event_id, e.name as event, e.category, e.photo, e.starts_at,
           (select hc.short_name from restix.colleges hc where hc.id = e.college_id) as college, (select ec.image from restix.event_covers ec where ec.event_id = e.id) as cover`;
interface EventRow { eventId: string; event: string; category: string; photo: number | null; startsAt: Date; college: string | null; cover: Buffer | null }
const eventOf = (r: EventRow): MailEvent => ({ id: r.eventId, name: r.event, category: r.category, photo: r.photo, cover: r.cover ? Buffer.from(r.cover) : null, college: r.college, startsAt: r.startsAt });

interface DealRow extends EventRow { buyerId: string; sellerId: string; buyer: string; seller: string; type: string; quantity: number; pricePaise: number; agreedPaise: number | null; offerPaise: number | null }
async function deal(inquiryId: string): Promise<DealRow | null> {
  const [d] = await asSystem((tx) => tx<DealRow[]>`
    select i.buyer_id, i.seller_id, b.display_name as buyer, s.display_name as seller, ${EVENT(tx)},
           t.name as type, i.quantity_requested as quantity, l.asking_price_paise as price_paise, i.agreed_price_paise as agreed_paise,
           (select o.amount_paise from restix.offers o where o.inquiry_id = i.id and o.status = 'open' order by o.created_at desc limit 1) as offer_paise
    from restix.inquiries i
    join restix.ticket_listings l on l.id = i.listing_id join restix.events e on e.id = l.event_id
    join restix.ticket_types t on t.id = l.ticket_type_id
    join restix.profiles b on b.id = i.buyer_id join restix.profiles s on s.id = i.seller_id
    where i.id = ${inquiryId}`);
  return d ?? null;
}
const seenBy = (d: DealRow, side: "buyer" | "seller"): MailDeal => ({ event: eventOf(d), other: side === "seller" ? d.buyer : d.seller, quantity: d.quantity, type: d.type, pricePaise: d.agreedPaise ?? d.pricePaise });

export async function alertNewRequest(inquiryId: string): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    const d = await deal(inquiryId);
    if (d) await toStudent(d.sellerId, "request", inquiryId, requestMail(seenBy(d, "seller"), d.offerPaise));
  });
}

export async function alertReply(inquiryId: string, accepted: boolean): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    const d = await deal(inquiryId);
    if (d) await toStudent(d.buyerId, "reply", inquiryId, accepted ? yesMail(seenBy(d, "buyer")) : passedMail(seenBy(d, "buyer")));
  });
}

export async function alertOffer(inquiryId: string, fromUser: string, amountPaise: number): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    const d = await deal(inquiryId);
    if (!d) return;
    const toSeller = fromUser === d.buyerId;
    await toStudent(toSeller ? d.sellerId : d.buyerId, "offer", `${inquiryId}:${amountPaise}`, offerMail(seenBy(d, toSeller ? "seller" : "buyer"), amountPaise, toSeller));
  });
}

/** To the seller, once their ticket is live. */
export async function alertListed(listingId: string): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    const [l] = await asSystem((tx) => tx<(EventRow & { sellerId: string; price: number })[]>`
      select l.seller_id, l.asking_price_paise as price, ${EVENT(tx)} from restix.ticket_listings l join restix.events e on e.id = l.event_id
      where l.id = ${listingId} and l.status = 'active'`);
    if (l) await toStudent(l.sellerId, "listed", listingId, listedMail(eventOf(l), l.price, listingId));
  });
}

/** Tells the people who asked for this event that a ticket in their budget is up: once a day per event each. */
export async function alertWanted(listingId: string): Promise<void> {
  if (!mailOn()) return;
  await later(async () => {
    // Fetch the event & cover ONCE (avoiding repeating up to 1.4 MB bytea per recipient) and cap at 20 recipients per listing.
    const data = await asSystem(async (tx) => {
      const [ev] = await tx<(EventRow & { price: number; day: string })[]>`
        select ${EVENT(tx)}, l.asking_price_paise as price, to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day
        from restix.ticket_listings l join restix.events e on e.id = l.event_id
        where l.id = ${listingId} and l.status = 'active' and l.expires_at > now()`;
      if (!ev) return null;
      const users = await tx<{ userId: string }[]>`
        select w.user_id
        from restix.ticket_listings l
        join restix.event_wants w on w.event_id = l.event_id
        join restix.profile_private pp on pp.user_id = w.user_id and pp.email_alerts
        join restix.profiles p on p.id = w.user_id and p.status = 'active' and p.closed_at is null and p.email_verified_at is not null
        where l.id = ${listingId} and w.user_id <> l.seller_id
          and (w.max_price_paise is null or w.max_price_paise >= l.asking_price_paise)
          and restix.college_can_buy(l.id, p.college_id)
          and not exists (
            select 1 from restix.alert_log al
            where al.user_id = w.user_id and al.kind = 'wanted' and al.ref = ${`${ev.eventId}:${ev.day}`}
          )
        order by w.created_at limit 20`;
      return { ev, users };
    });
    if (!data || !data.users.length) return;
    const mail = wantedMail(eventOf(data.ev), data.ev.price, listingId);
    for (const { userId } of data.users) {
      await toStudent(userId, "wanted", `${data.ev.eventId}:${data.ev.day}`, mail);
    }
  });
}

/**
 * The morning run, from the daily job: asks sellers with an event in the next two days whether they
 * still have the ticket, and tells the admin what has been waiting for more than a day.
 * Bounded per invocation so Vercel's serverless timeout is never exceeded.
 */
export async function morningRun(): Promise<{ asked: number; digest: boolean }> {
  if (!mailOn()) return { asked: 0, digest: false };
  const deadline = Date.now() + 38_000;
  let digest = false;
  const to = deskAddress();
  if (to) {
    const [w] = await asSystem((tx) => tx<{ reports: number; appeals: number; reviews: number; requests: number; colleges: number; failed: number; day: string }[]>`
      select (select count(*)::int from restix.reports where status = 'open' and created_at < now() - interval '24 hours') as reports,
             (select count(*)::int from restix.appeals where status = 'open' and created_at < now() - interval '24 hours') as appeals,
             (select count(*)::int from restix.ticket_listings where status = 'pending_review' and expires_at > now() and updated_at < now() - interval '24 hours') as reviews,
             (select count(*)::int from restix.event_suggestions where status = 'open' and created_at < now() - interval '24 hours') as requests,
             (select count(*)::int from restix.college_requests where status = 'open') as colleges,
             (select count(*)::int from restix.alert_log where status = 'failed' and created_at > now() - interval '24 hours') as failed,
             to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day`);
    const lines = ([[w.reports, "reports"], [w.appeals, "appeals"], [w.reviews, "listings to check"], [w.requests, "event requests"], [w.colleges, "college requests"], [w.failed, "alert emails that failed"]] as const)
      .filter(([n]) => n > 0).map(([n, label]) => `${n} ${label}`);
    const things = w.reports + w.appeals + w.reviews + w.requests + w.colleges + w.failed;
    if (lines.length) {
      digest = await deliver(to, null, "digest", w.day, deskMail({ subject: `${things} ${things === 1 ? "thing" : "things"} waiting at ResTix`, tag: "good morning", title: "waiting on you.", facts: lines, big: String(things), bigNote: "in all", line: `${lines.join(", ")}. Each has waited more than a day.`, button: "Open the dashboard", href: "/admin" }));
    }
  }
  if (!(await siteSettings()).emailsOn || Date.now() >= deadline) return { asked: 0, digest };
  const listings = await asSystem((tx) => tx<(EventRow & { id: string; sellerId: string })[]>`
    select l.id, l.seller_id, ${EVENT(tx)}
    from restix.ticket_listings l
    join restix.events e on e.id = l.event_id
    join restix.profiles p on p.id = l.seller_id
    join restix.profile_private pp on pp.user_id = l.seller_id
    where l.status = 'active' and l.expires_at > now() and e.status <> 'cancelled' and not e.is_fixture
      and e.starts_at between now() and now() + interval '48 hours'
      and coalesce(l.confirmed_at, l.published_at, l.created_at) < now() - interval '24 hours'
      and p.status = 'active' and p.closed_at is null and p.email_verified_at is not null and pp.email_alerts
      and not exists (select 1 from restix.alert_log al where al.user_id = l.seller_id and al.kind = 'still' and al.ref = l.id::text)
    order by e.starts_at limit 25`);
  let asked = 0;
  for (const l of listings) {
    if (Date.now() >= deadline) break;
    await toStudent(l.sellerId, "still", l.id, stillMail(eventOf(l)));
    asked++;
  }
  if (Date.now() >= deadline) return { asked, digest };
  // Single query for unconfirmed post-event deals (no N+1 per deal) and capped at 25 per cron run.
  const deals = await asSystem((tx) => tx<(DealRow & { id: string; askSeller: boolean; askBuyer: boolean })[]>`
    select i.id, i.buyer_id, i.seller_id, b.display_name as buyer, s.display_name as seller, ${EVENT(tx)},
           t.name as type, i.quantity_requested as quantity, l.asking_price_paise as price_paise, i.agreed_price_paise as agreed_paise,
           null::int as offer_paise,
           (not exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.user_id = i.seller_id)
            and s.status = 'active' and s.closed_at is null and s.email_verified_at is not null and sp.email_alerts
            and not exists (select 1 from restix.alert_log al where al.user_id = i.seller_id and al.kind = 'after' and al.ref = i.id::text)) as ask_seller,
           (not exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.user_id = i.buyer_id)
            and b.status = 'active' and b.closed_at is null and b.email_verified_at is not null and bp.email_alerts
            and not exists (select 1 from restix.alert_log al where al.user_id = i.buyer_id and al.kind = 'after' and al.ref = i.id::text)) as ask_buyer
    from restix.inquiries i
    join restix.ticket_listings l on l.id = i.listing_id join restix.events e on e.id = l.event_id
    join restix.ticket_types t on t.id = l.ticket_type_id
    join restix.profiles b on b.id = i.buyer_id join restix.profile_private bp on bp.user_id = i.buyer_id
    join restix.profiles s on s.id = i.seller_id join restix.profile_private sp on sp.user_id = i.seller_id
    where i.status in ('accepted', 'closed') and i.responded_at is not null and not e.is_fixture
      and coalesce(e.ends_at, e.starts_at) between now() - interval '36 hours' and now() - interval '6 hours'
      and (
        (not exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.user_id = i.seller_id)
         and s.status = 'active' and s.closed_at is null and s.email_verified_at is not null and sp.email_alerts
         and not exists (select 1 from restix.alert_log al where al.user_id = i.seller_id and al.kind = 'after' and al.ref = i.id::text))
        or
        (not exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.user_id = i.buyer_id)
         and b.status = 'active' and b.closed_at is null and b.email_verified_at is not null and bp.email_alerts
         and not exists (select 1 from restix.alert_log al where al.user_id = i.buyer_id and al.kind = 'after' and al.ref = i.id::text))
      )
    order by i.created_at desc limit 25`);
  for (const d of deals) {
    if (Date.now() >= deadline) break;
    if (d.askSeller) await toStudent(d.sellerId, "after", d.id, afterMail(seenBy(d, "seller"), true));
    if (Date.now() >= deadline) break;
    if (d.askBuyer) await toStudent(d.buyerId, "after", d.id, afterMail(seenBy(d, "buyer"), false));
  }
  return { asked, digest };
}

/** A server error, at most one email an hour per page, with no user data in it. */
export async function alertError(path: string, message: string): Promise<void> {
  if (!mailOn() || !(await allow("errorAlert", path.slice(0, 80)))) return;
  await alertAdmin("error", `${path.slice(0, 80)}:${new Date().toISOString().slice(0, 13)}`, deskMail({
    subject: `Something broke on ${path}`, tag: "site error", title: "something broke.", facts: [path.slice(0, 50)],
    line: `${message.slice(0, 200)} You get at most one of these an hour for each page.`, button: "Open the dashboard", href: "/admin",
  }));
}

export interface AlertStatus { on: boolean; adminOn: boolean; sentToday: number; failedToday: number; lastError: string | null; subscribers: number; cap: number }
/** For the admin page. The caller has already checked the role. */
export async function alertStatus(): Promise<AlertStatus> {
  const [r] = await asSystem((tx) => tx<{ sent: number; failed: number; lastError: string | null; subscribers: number }[]>`
    select (select count(*)::int from restix.alert_log where status = 'sent' and created_at > now() - interval '24 hours') as sent,
           (select count(*)::int from restix.alert_log where status = 'failed' and created_at > now() - interval '24 hours') as failed,
           (select error from restix.alert_log where status = 'failed' and created_at > now() - interval '24 hours' order by created_at desc limit 1) as last_error,
           (select count(*)::int from restix.profile_private where email_alerts) as subscribers`);
  return { on: mailOn(), adminOn: Boolean(deskAddress()), sentToday: r.sent, failedToday: r.failed, lastError: r.lastError, subscribers: r.subscribers, cap: DAILY_CAP };
}

/** One email to the admin address, so they can see that email works. */
export async function sendTestAlert(): Promise<{ ok: boolean; error?: string }> {
  const to = deskAddress();
  if (!mailOn() || !to) return { ok: false, error: "Email isn't set up yet." };
  const sent = await deliver(to, null, "test", new Date().toISOString(), deskMail({ subject: "ResTix email works", tag: "test", title: "email works.", facts: ["Reports, appeals, requests", "They all land here"], line: "This is the test you asked for. Anything that needs a decision arrives like this.", button: "Open the dashboard", href: "/admin" }));
  return sent ? { ok: true } : { ok: false, error: "The mail server said no. The reason is on this page after a reload." };
}
