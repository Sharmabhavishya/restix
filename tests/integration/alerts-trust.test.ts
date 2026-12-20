// Email alerts, college requests, entry rules, "still have it?", buyer track record and wanted prices
// (migration 20261216090000). A tiny SMTP server in this process catches what would have been sent.
import { createServer, type Server } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db, makeEvent, makeListing, makeUser, outcome, giveNumber } from "./helpers";

const { asUser, asSystem } = db;
const inbox: { to: string; body: string }[] = [];
let server: Server;

beforeAll(async () => {
  server = createServer((socket) => {
    let to = ""; let data = ""; let reading = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      const text = chunk.toString();
      if (reading) {
        data += text;
        if (data.endsWith("\r\n.\r\n")) { inbox.push({ to, body: data }); data = ""; reading = false; socket.write("250 ok\r\n"); }
        return;
      }
      for (const cmd of text.split("\r\n").filter(Boolean)) {
        if (/^EHLO/i.test(cmd)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(cmd)) socket.write("235 ok\r\n");
        else if (/^RCPT TO:<(.+)>/i.test(cmd)) { to = /<(.+)>/.exec(cmd)![1]; socket.write("250 ok\r\n"); }
        else if (/^DATA/i.test(cmd)) { reading = true; socket.write("354 go\r\n"); }
        else if (/^QUIT/i.test(cmd)) { socket.write("221 bye\r\n"); socket.end(); }
        else socket.write("250 ok\r\n");
      }
    });
    socket.on("error", () => {});
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = String((server.address() as { port: number }).port);
  process.env.SMTP_USER = "alerts@test.local";
  process.env.SMTP_PASS = "not-a-real-password";
  process.env.ADMIN_ALERT_EMAIL = "owner@test.local";
});
afterAll(() => { server.close(); });
beforeEach(() => { inbox.length = 0; });

const alertsOn = (id: string) => asUser(id, (tx) => tx`update restix.profile_private set email_alerts = true where user_id = ${id}`);
const inquiries = () => import("@/server/inquiries");

describe("email alerts", () => {
  it("emails a seller about a request only when they switched alerts on, without contact details", async () => {
    const { sendInquiry, respondToInquiry } = await inquiries();
    const [seller, quiet, buyer] = [await makeUser(), await makeUser(), await makeUser()];
    await alertsOn(seller.id); await alertsOn(buyer.id);
    await giveNumber(buyer.id, '+919876543214'); await giveNumber(seller.id, '+919876543215');
    const loud = await makeListing(seller.id); const silent = await makeListing(quiet.id);
    const secret = "my secret message about the gate";
    expect((await sendInquiry(buyer.id, { listingId: loud.listingId, quantity: 1, message: secret })).ok).toBe(true);
    expect((await sendInquiry(buyer.id, { listingId: silent.listingId, quantity: 1, message: secret })).ok).toBe(true);
    expect(inbox.map((m) => m.to)).toEqual([seller.email]);
    expect(inbox[0].body).not.toMatch(/98765432(14|15)/);
    expect(inbox[0].body).not.toContain(buyer.email);
    expect(inbox[0].body).not.toContain("secret");

    inbox.length = 0;
    const [{ id }] = await asUser(seller.id, (tx) => tx<{ id: string }[]>`select id from restix.inquiries where listing_id = ${loud.listingId}`);
    expect((await respondToInquiry(seller.id, { inquiryId: id, decision: "accept", shareWhatsapp: true, note: null })).ok).toBe(true);
    expect(inbox.map((m) => m.to)).toEqual([buyer.email]);
    expect(inbox[0].body).not.toMatch(/98765432(14|15)/);
  });

  it("tells people who want a ticket only when it is inside their top price, once a day", async () => {
    const { alertWanted } = await import("@/server/alerts");
    const { setWant, setWantDetails } = await import("@/server/wants");
    const [seller, rich, poor] = [await makeUser(), await makeUser(), await makeUser()];
    const first = await makeListing(seller.id); // ₹500
    for (const [u, max] of [[rich, 60000], [poor, 40000]] as const) {
      await alertsOn(u.id);
      await setWant(u.id, first.eventId, true);
      expect((await setWantDetails(u.id, first.eventId, { quantity: 2, maxPricePaise: max })).ok).toBe(true);
    }
    await alertWanted(first.listingId);
    expect(inbox.map((m) => m.to)).toEqual([rich.email]);
    const second = await makeListing(seller.id, { eventId: first.eventId, ticketTypeId: first.ticketTypeId });
    await alertWanted(second.listingId);
    expect(inbox).toHaveLength(1);
  });

  it("emails everyone about their own sign-in, at most once in 12 hours, with no address in it", async () => {
    const { alertSignIn } = await import("@/server/alerts");
    const [u, banned] = [await makeUser(), await makeUser()]; // neither switched alerts on
    await asSystem((tx) => tx`update restix.profiles set status = 'suspended' where id = ${banned.id}`);
    const left = 60_000 - (Date.now() % 60_000); // "one a minute" goes by the clock, so don't straddle two
    if (left < 2_000) await new Promise((r) => setTimeout(r, left));
    await alertSignIn(u.id, true);
    await alertSignIn(u.id, false); // same minute: one email is enough
    await alertSignIn(banned.id, false);
    expect(inbox.map((m) => m.to)).toEqual([u.email]);
    expect(inbox[0].body).toContain("Subject: Welcome to ResTix");
    expect(inbox[0].body).not.toContain("Turn these emails off");
    expect(inbox[0].body.split("\r\n\r\n").slice(1).join()).not.toContain(u.email);

    inbox.length = 0;
    await asSystem((tx) => tx`insert into restix.alert_log (user_id, kind, ref, status) select ${u.id}, 'sign_in', 'old' || n, 'sent' from generate_series(1, 4) n`);
    await asSystem((tx) => tx`update restix.alert_log set ref = 'old0' where user_id = ${u.id} and ref not like 'old%'`);
    await alertSignIn(u.id, false);
    expect(inbox).toEqual([]);
  });

  it("sends reports to the admin address", async () => {
    const { submitReport } = await import("@/server/moderation");
    const [seller, buyer] = [await makeUser(), await makeUser()];
    const l = await makeListing(seller.id);
    expect((await submitReport(buyer.id, { listingId: l.listingId, reason: "other", details: "private words here" })).ok).toBe(true);
    expect(inbox.map((m) => m.to)).toEqual(["owner@test.local"]);
    expect(inbox[0].body).not.toContain("private words");
  });

  it("draws the ticket into the email, and still sends the words when it can't", async () => {
    const { drawArt } = await import("@/mail/art");
    const { yesMail } = await import("@/mail/mails");
    const { renderMail, ART_ID } = await import("@/mail/template");
    const mail = yesMail({ event: { id: "x", name: "A <b>very</b> long name of a fest that goes on", category: "nope", photo: null, college: "SNU", startsAt: new Date() }, other: "Dev P", quantity: 1, type: "Day pass", pricePaise: 90000 });
    const picture = await drawArt(mail.art);
    expect(picture.subarray(0, 2).toString("hex")).toBe("ffd8"); // a JPEG
    expect(picture.length).toBeLessThan(500_000);
    const withIt = renderMail(mail, { base: "https://restix.test", off: "/account#alerts" });
    expect(withIt.html).toContain(`cid:${ART_ID}`);
    expect(withIt.html).not.toContain("<b>very</b>");
    const without = renderMail(mail, { base: "https://restix.test", withArt: false });
    expect(without.html).not.toContain("cid:");
    for (const m of [withIt.text, without.html]) { expect(m).toContain("it's a yes."); expect(m).toContain("₹900"); }
  });

  it("sends the desk's mail to the sending account when no other address is set", async () => {
    const { deskAddress } = await import("@/server/alerts");
    expect(deskAddress({ SMTP_USER: "desk@test.local" })).toBe("desk@test.local");
    expect(deskAddress({ SMTP_USER: "desk@test.local", ADMIN_ALERT_EMAIL: "owner@test.local" })).toBe("owner@test.local");
  });

  it("keeps the alert log and other people's switches out of reach", async () => {
    const [a, b] = [await makeUser(), await makeUser()];
    expect(await outcome(asUser(a.id, (tx) => tx`select 1 from restix.alert_log`))).toBe("42501");
    const rows = await asUser(a.id, (tx) => tx`update restix.profile_private set email_alerts = true where user_id = ${b.id} returning user_id`);
    expect(rows).toHaveLength(0);
  });

  it("alertWanted() does not starve eligible users behind >20 opted-out, unverified, or already-alerted users", async () => {
    const { alertWanted } = await import("@/server/alerts");
    const seller = await makeUser();
    const { eventId, ticketTypeId, listingId } = await makeListing(seller.id);
    const [{ day }] = await asSystem((tx) => tx<{ day: string }[]>`select to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day`);

    // 24 ineligible preceding wants (mix of opted-out, unverified, suspended, and already-alerted today)
    for (let i = 0; i < 24; i++) {
      const u = await makeUser({ verified: i % 3 !== 0, status: i % 3 === 1 ? "suspended" : "active" });
      if (i % 3 === 2) {
        await alertsOn(u.id);
        await asSystem((tx) => tx`insert into restix.alert_log (user_id, kind, ref, status) values (${u.id}, 'wanted', ${`${eventId}:${day}`}, 'sent')`);
      }
      await asSystem((tx) => tx`
        insert into restix.event_wants (event_id, user_id, quantity, created_at)
        values (${eventId}, ${u.id}, 1, now() - interval '2 hours' + (${i} * interval '1 second'))`);
    }

    // 2 eligible users added after the 24 ineligible rows
    const [e1, e2] = [await makeUser(), await makeUser()];
    await alertsOn(e1.id);
    await alertsOn(e2.id);
    await asSystem((tx) => tx`
      insert into restix.event_wants (event_id, user_id, quantity, created_at)
      values (${eventId}, ${e1.id}, 1, now() - interval '1 minute'),
             (${eventId}, ${e2.id}, 1, now())`);

    // Ensure a second listing doesn't reuse an earlier wanted ref if eventId is fresh
    void ticketTypeId;
    await alertWanted(listingId);
    expect(inbox.map((m) => m.to)).toEqual([e1.email, e2.email]);
  });

  it("morningRun() sends Admin Digest first and does not starve eligible reminders behind >25 ineligible rows", async () => {
    const { morningRun } = await import("@/server/alerts");
    const [{ day }] = await asSystem((tx) => tx<{ day: string }[]>`select to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM-DD') as day`);
    await asSystem((tx) => tx`delete from restix.alert_log where kind = 'digest' and ref = ${day}`);

    // Create an old open report so the Admin Digest has something to report.
    const reporter = await makeUser();
    const reportedSeller = await makeUser();
    const reportedListing = await makeListing(reportedSeller.id);
    await asSystem((tx) => tx`
      insert into restix.reports (reporter_id, listing_id, reason, status, created_at)
      values (${reporter.id}, ${reportedListing.listingId}, 'other', 'open', now() - interval '25 hours')`);

    // >25 ineligible "still have it?" listings with earlier starts_at (opted out or already alerted)
    const { eventId: soonEvId, ticketTypeId: soonTtId } = await makeEvent();
    for (let i = 0; i < 26; i++) {
      const s = await makeUser();
      if (i % 2 === 0) await alertsOn(s.id);
      const [l] = await asSystem((tx) => tx<{ id: string }[]>`
        insert into restix.ticket_listings (event_id, ticket_type_id, seller_id, format, quantity, asking_price_paise,
          handover_method, status, expires_at, created_at, published_at)
        values (${soonEvId}, ${soonTtId}, ${s.id}, 'wristband', 1, 50000, 'in_person', 'active',
                now() + interval '12 hours', now() - interval '26 hours', now() - interval '26 hours')
        returning id`);
      if (i % 2 === 0) {
        await asSystem((tx) => tx`insert into restix.alert_log (user_id, kind, ref, status) values (${s.id}, 'still', ${l.id}, 'sent')`);
      }
    }
    await asSystem((tx) => tx`update restix.events set starts_at = now() + interval '10 hours', ends_at = now() + interval '14 hours', is_fixture = false where id = ${soonEvId}`);

    // 1 eligible "still have it?" listing with slightly later starts_at
    const eligibleStillSeller = await makeUser();
    await alertsOn(eligibleStillSeller.id);
    const { eventId: laterSoonEvId, ticketTypeId: laterSoonTtId } = await makeEvent();
    const [eligibleStillListing] = await asSystem((tx) => tx<{ id: string }[]>`
      insert into restix.ticket_listings (event_id, ticket_type_id, seller_id, format, quantity, asking_price_paise,
        handover_method, status, expires_at, created_at, published_at)
      values (${laterSoonEvId}, ${laterSoonTtId}, ${eligibleStillSeller.id}, 'wristband', 1, 50000, 'in_person', 'active',
              now() + interval '22 hours', now() - interval '26 hours', now() - interval '26 hours')
      returning id`);
    void eligibleStillListing;
    await asSystem((tx) => tx`update restix.events set starts_at = now() + interval '20 hours', ends_at = now() + interval '24 hours', is_fixture = false where id = ${laterSoonEvId}`);

    // >25 ineligible "after" deals with newer created_at (deals query orders by i.created_at desc limit 25)
    const { eventId: pastEvId, ticketTypeId: pastTtId } = await makeEvent();
    for (let i = 0; i < 26; i++) {
      const [s, b] = [await makeUser(), await makeUser()];
      const l = await makeListing(s.id, { eventId: pastEvId, ticketTypeId: pastTtId });
      await asSystem((tx) => tx`
        insert into restix.inquiries (listing_id, buyer_id, seller_id, quantity_requested, message, status, responded_at, created_at)
        values (${l.listingId}, ${b.id}, ${s.id}, 1, 'Hey, is this still available?', 'accepted', now() - interval '2 hours', now() - interval '1 hour' + (${i} * interval '1 second'))`);
    }

    // 1 eligible "after" deal with older created_at
    const [afterSeller, afterBuyer] = [await makeUser(), await makeUser()];
    await alertsOn(afterSeller.id);
    await alertsOn(afterBuyer.id);
    const afterListing = await makeListing(afterSeller.id, { eventId: pastEvId, ticketTypeId: pastTtId });
    await asSystem((tx) => tx`
      insert into restix.inquiries (listing_id, buyer_id, seller_id, quantity_requested, message, status, responded_at, created_at)
      values (${afterListing.listingId}, ${afterBuyer.id}, ${afterSeller.id}, 1, 'Hey, is this still available?', 'accepted', now() - interval '4 hours', now() - interval '5 hours')`);
    await asSystem((tx) => tx`update restix.ticket_listings set expires_at = now() - interval '12 hours', version = version + 1 where event_id = ${pastEvId}`);
    await asSystem((tx) => tx`update restix.events set starts_at = now() - interval '16 hours', ends_at = now() - interval '12 hours', is_fixture = false where id = ${pastEvId}`);

    const res = await morningRun();
    expect(res).toEqual({ asked: 1, digest: true });
    expect(inbox[0].to).toBe("owner@test.local");
    expect(inbox.map((m) => m.to)).toEqual([
      "owner@test.local",
      eligibleStillSeller.email,
      afterSeller.email,
      afterBuyer.email,
    ]);
    const [digestLog] = await asSystem((tx) => tx<{ status: string }[]>`
      select status from restix.alert_log where kind = 'digest' and ref = ${day} and user_id is null`);
    expect(digestLog?.status).toBe("sent");
  });
});

describe("college requests", () => {
  it("cleans what people paste and refuses nonsense", async () => {
    const { collegeRequestInput } = await import("@/server/college-requests");
    expect(collegeRequestInput.parse({ name: " VIT Vellore ", emailDomain: "me@VITstudent.ac.in" }).emailDomain).toBe("vitstudent.ac.in");
    expect(collegeRequestInput.parse({ name: "VIT", emailDomain: "https://www.vit.ac.in/home" }).emailDomain).toBe("vit.ac.in");
    expect(collegeRequestInput.safeParse({ name: "VIT", emailDomain: "not a domain" }).success).toBe(false);
    expect(collegeRequestInput.safeParse({ name: "VIT", contactEmail: "nope" }).success).toBe(false);
  });

  it("stops one address after three, and only admins can read or answer them", async () => {
    const { requestCollege, collegeRequests, decideCollegeRequest } = await import("@/server/college-requests");
    const input = { name: `College ${Date.now()}`, emailDomain: "example.ac.in", contactEmail: "someone@example.com" };
    for (let i = 0; i < 3; i++) expect((await requestCollege(input, "203.0.113.9")).ok).toBe(true);
    expect((await requestCollege(input, "203.0.113.9")).ok).toBe(false);
    expect(inbox[0].to).toBe("owner@test.local");
    const [student, mod, collegeAdmin, platformAdmin] = [
      await makeUser(),
      await makeUser({ role: "moderator" }),
      await makeUser({ role: "admin" }),
      await makeUser({ role: "admin", platform: true }),
    ];
    expect(await collegeRequests(student.id)).toHaveLength(0);
    expect(await collegeRequests(mod.id)).toHaveLength(0);
    expect(await collegeRequests(collegeAdmin.id)).toHaveLength(0);
    const mine = (await collegeRequests(platformAdmin.id)).filter((r) => r.name === input.name);
    expect(mine).toHaveLength(3);
    expect((await decideCollegeRequest(mod.id, mine[0].id, "added")).ok).toBe(false);
    expect((await decideCollegeRequest(collegeAdmin.id, mine[0].id, "added")).ok).toBe(false);
    expect((await decideCollegeRequest(platformAdmin.id, mine[0].id, "added")).ok).toBe(true);
    expect(await outcome(asUser(student.id, (tx) => tx`insert into restix.college_requests (name) values ('Sneaky College')`))).toBe("42501");
    await asSystem((tx) => tx`select restix.purge_alerts()`);
    expect((await collegeRequests(platformAdmin.id)).find((r) => r.id === mine[0].id)?.contactEmail).toBeNull();
  });
});

describe("trust signals", () => {
  it("lets only the seller confirm a live listing, with the database's own time", async () => {
    const { confirmListing } = await import("@/server/listings");
    const [seller, other] = [await makeUser(), await makeUser()];
    const l = await makeListing(seller.id);
    expect(await confirmListing(other.id, l.listingId)).toBe(false);
    expect(await confirmListing(seller.id, l.listingId)).toBe(true);
    expect(await outcome(asUser(seller.id, (tx) => tx`update restix.ticket_listings set confirmed_at = now() + interval '5 days' where id = ${l.listingId}`))).toBe("42501");
    const sold = await makeListing(seller.id, { status: "sold" });
    expect(await confirmListing(seller.id, sold.listingId)).toBe(false);
  });

  it("shows a buyer's handovers only to sellers they asked, and counts only what both confirmed", async () => {
    const { buyerHandovers, sendInquiry } = await inquiries();
    const [seller, buyer, stranger] = [await makeUser(), await makeUser(), await makeUser()];
    const l = await makeListing(seller.id);
    await sendInquiry(buyer.id, { listingId: l.listingId, quantity: 1, message: "Is this still available?" });
    const confirm = (who: string, party: string) => asSystem((tx) => tx`
      insert into restix.transaction_confirmations (inquiry_id, user_id, party, outcome)
      select id, ${who}, ${party}, 'completed' from restix.inquiries where listing_id = ${l.listingId}`);
    await confirm(buyer.id, "buyer");
    expect((await buyerHandovers(seller.id, [buyer.id])).get(buyer.id)).toBe(0);
    await confirm(seller.id, "seller");
    expect((await buyerHandovers(seller.id, [buyer.id])).get(buyer.id)).toBe(1);
    expect((await buyerHandovers(stranger.id, [buyer.id])).size).toBe(0);
  });

  it("gives sellers demand totals without names, and hides other people's rows", async () => {
    const { eventDemand, setWant, setWantDetails } = await import("@/server/wants");
    const ev = await makeEvent();
    const [a, b, seller] = [await makeUser(), await makeUser(), await makeUser()];
    await setWant(a.id, ev.eventId, true); await setWantDetails(a.id, ev.eventId, { quantity: 2, maxPricePaise: 50000 });
    await setWant(b.id, ev.eventId, true);
    expect(await eventDemand(seller.id, ev.eventId)).toEqual({ people: 2, tickets: 3, budgets: [50000] });
    expect((await eventDemand(a.id, ev.eventId)).people).toBe(1);
    expect(await asUser(seller.id, (tx) => tx`select 1 from restix.event_wants where event_id = ${ev.eventId}`)).toHaveLength(0);
    expect(await asUser(b.id, (tx) => tx`update restix.event_wants set quantity = 9 where user_id = ${a.id} returning 1`)).toHaveLength(0);
  });

  it("lets moderators, not students, set who gets in", async () => {
    const ev = await makeEvent();
    const student = await makeUser(); const mod = await makeUser({ role: "moderator" });
    const set = (id: string) => asUser(id, (tx) => tx`update restix.events set entry_rule = 'host_only' where id = ${ev.eventId} returning id`);
    expect(await set(student.id)).toHaveLength(0);
    expect(await set(mod.id)).toHaveLength(1);
  });
});
