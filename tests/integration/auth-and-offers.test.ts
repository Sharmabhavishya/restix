import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import path from "node:path";
import { promisify } from "node:util";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, makeEvent, makeListing, makeUser, outcome } from "./helpers";

const execFileAsync = promisify(execFile);
const { asSystem, asUser } = db;

let mockDevCookie: string | undefined;

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "restix_dev_session" && mockDevCookie ? { value: mockDevCookie } : undefined,
  }),
  headers: async () => new Headers(),
}));

const inbox: { to: string; body: string }[] = [];
let server: Server;

beforeAll(async () => {
  server = createServer((socket) => {
    let to = "";
    let data = "";
    let reading = false;
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      const text = chunk.toString();
      if (reading) {
        data += text;
        if (data.endsWith("\r\n.\r\n")) {
          inbox.push({ to, body: data });
          data = "";
          reading = false;
          socket.write("250 ok\r\n");
        }
        return;
      }
      for (const cmd of text.split("\r\n").filter(Boolean)) {
        if (/^EHLO/i.test(cmd)) socket.write("250-test\r\n250 AUTH PLAIN\r\n");
        else if (/^AUTH/i.test(cmd)) socket.write("235 ok\r\n");
        else if (/^RCPT TO:<(.+)>/i.test(cmd)) {
          to = /<(.+)>/.exec(cmd)![1];
          socket.write("250 ok\r\n");
        } else if (/^DATA/i.test(cmd)) {
          reading = true;
          socket.write("354 go\r\n");
        } else if (/^QUIT/i.test(cmd)) {
          socket.write("221 bye\r\n");
          socket.end();
        } else socket.write("250 ok\r\n");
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
  vi.resetModules();
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  inbox.length = 0;
  mockDevCookie = undefined;
});

async function actAs(user: { id: string; email: string } | null) {
  if (!user) {
    mockDevCookie = undefined;
    return;
  }
  const { encodeDevSession } = await import("@/server/auth/dev-session");
  mockDevCookie = encodeDevSession({ sub: user.id, email: user.email, name: "Test User" });
}

describe("owner sign-in & release script", () => {
  it("completes sign-in for restix.co@gmail.com when DEFAULT_COLLEGE_SLUG is unset, falling back to the first college", async () => {
    const prev = process.env.DEFAULT_COLLEGE_SLUG;
    delete process.env.DEFAULT_COLLEGE_SLUG;
    vi.resetModules();
    const ownerId = randomUUID();
    try {
      const { completeSignIn } = await import("@/server/auth/complete-sign-in");
      await asSystem((tx) => tx`insert into auth.users (id, email) values (${ownerId}, 'restix.co@gmail.com')`);
      const res = await completeSignIn({
        id: ownerId,
        email: "restix.co@gmail.com",
        emailVerified: true,
        fullName: "ResTix Owner",
      });
      expect(res).toEqual({ ok: true, isNew: true, onboarded: false });

      const [firstCollege] = await asSystem(
        (tx) => tx<{ id: string }[]>`select id from restix.colleges order by created_at asc limit 1`,
      );
      const [profile] = await asSystem(
        (tx) => tx<{ collegeId: string }[]>`select college_id from restix.profiles where id = ${ownerId}`,
      );
      const [role] = await asSystem(
        (tx) => tx<{ role: string; platform: boolean }[]>`select role, platform from restix.admin_roles where user_id = ${ownerId}`,
      );
      expect(profile.collegeId).toBe(firstCollege.id);
      expect(role).toEqual({ role: "admin", platform: true });
    } finally {
      if (prev === undefined) delete process.env.DEFAULT_COLLEGE_SLUG;
      else process.env.DEFAULT_COLLEGE_SLUG = prev;
      vi.resetModules();
    }
  });

  it("runs scripts/release.ts cleanly without server-only crash and promotes restix.co@gmail.com via makeListedOwners", async () => {
    const root = path.resolve(import.meta.dirname, "../..");
    const releaseSrc = readFileSync(path.join(root, "scripts/release.ts"), "utf8");
    expect(releaseSrc).toContain('"restix.co@gmail.com"');
    expect(releaseSrc).toContain("makeListedOwners");

    const { stdout } = await execFileAsync("npx", ["tsx", "scripts/release.ts"], {
      cwd: root,
      env: { ...process.env, VERCEL_ENV: "" },
    });
    expect(stdout).toContain("release: not a production build, database left alone");

    // Verify makeListedOwners promotes restix.co@gmail.com against PGlite.
    await asSystem((tx) => tx`delete from restix.admin_roles where user_id in (select user_id from restix.profile_private where lower(email) = 'restix.co@gmail.com')`);
    const { makeListedOwners } = await import("../../scripts/owner");
    const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });
    try {
      const msg = await makeListedOwners(sql, "restix.co@gmail.com");
      expect(msg).toContain("1 listed, 1 given the role now");
      const [role] = await asSystem(
        (tx) => tx<{ role: string; platform: boolean }[]>`
          select r.role, r.platform from restix.admin_roles r
          join restix.profile_private pp on pp.user_id = r.user_id
          where lower(pp.email) = 'restix.co@gmail.com'`,
      );
      expect(role).toEqual({ role: "admin", platform: true });
    } finally {
      await sql.end();
    }
  });
});

describe("offer access control (answerOffer + RLS)", () => {
  async function setupOpenOffer() {
    const seller = await makeUser();
    const buyer = await makeUser();
    const { listingId } = await makeListing(seller.id, { negotiable: true });
    const { sendInquiry } = await import("@/server/inquiries");
    expect((await sendInquiry(buyer.id, { listingId, quantity: 1, message: "Still available?", offerPaise: 35000 })).ok).toBe(true);
    const [inq] = await asSystem((tx) => tx<{ id: string }[]>`select id from restix.inquiries where listing_id = ${listingId}`);
    const [buyerOffer] = await asSystem(
      (tx) => tx<{ id: string }[]>`select id from restix.offers where inquiry_id = ${inq.id} and status = 'open'`,
    );
    return { seller, buyer, inquiryId: inq.id, buyerOfferId: buyerOffer.id };
  }

  function formFor(offerId: string, decision: "accept" | "decline" | "withdraw") {
    const fd = new FormData();
    fd.set("offerId", offerId);
    fd.set("decision", decision);
    return fd;
  }

  it.each([
    { label: "suspended", apply: async (id: string) => asSystem((tx) => tx`update restix.profiles set status = 'suspended' where id = ${id}`) },
    { label: "closed", apply: async (id: string) => asSystem((tx) => tx`update restix.profiles set closed_at = now() where id = ${id}`) },
    { label: "unverified", apply: async (id: string) => asSystem((tx) => tx`update restix.profiles set email_verified_at = null where id = ${id}`) },
  ])("blocks $label users from withdrawing, declining, accepting, or inserting offers (answerOffer + RLS 42501)", async ({ apply }) => {
    const { answerOffer } = await import("@/app/(app)/inquiries/actions");
    const { seller, buyer, inquiryId, buyerOfferId } = await setupOpenOffer();

    // Buyer has an open offer (tests withdraw); seller receives it (tests decline & accept).
    await apply(buyer.id);
    await apply(seller.id);

    // 1. Server action checks
    await actAs(buyer);
    expect(await answerOffer({}, formFor(buyerOfferId, "withdraw"))).toMatchObject({ error: expect.any(String) });
    expect((await answerOffer({}, formFor(buyerOfferId, "withdraw"))).ok).toBeUndefined();

    await actAs(seller);
    expect((await answerOffer({}, formFor(buyerOfferId, "decline"))).ok).toBeUndefined();
    expect((await answerOffer({}, formFor(buyerOfferId, "accept"))).ok).toBeUndefined();

    // 2. Direct Postgres RLS checks: USING (can_browse()) hides rows on update (0 rows returned), and WITH CHECK raises 42501 on insert.
    expect(await asUser(buyer.id, (tx) => tx`update restix.offers set status = 'withdrawn' where id = ${buyerOfferId} returning id`)).toHaveLength(0);
    expect(await asUser(seller.id, (tx) => tx`update restix.offers set status = 'declined' where id = ${buyerOfferId} returning id`)).toHaveLength(0);
    expect(await asUser(seller.id, (tx) => tx`update restix.offers set status = 'accepted' where id = ${buyerOfferId} returning id`)).toHaveLength(0);
    expect(await outcome(asUser(seller.id, (tx) => tx`insert into restix.offers (inquiry_id, from_user, amount_paise) values (${inquiryId}, ${seller.id}, 40000)`))).toBe("42501");

    const [stillOpen] = await asSystem((tx) => tx<{ status: string }[]>`select status from restix.offers where id = ${buyerOfferId}`);
    expect(stillOpen.status).toBe("open");
  });

  it("allows restricted users to withdraw or decline open offers, while blocking accept and insert", async () => {
    const { answerOffer } = await import("@/app/(app)/inquiries/actions");
    const { makeOffer } = await import("@/server/offers");

    // Case A: restricted buyer withdraws their own open offer
    const caseA = await setupOpenOffer();
    await asSystem((tx) => tx`update restix.profiles set status = 'restricted' where id = ${caseA.buyer.id}`);
    await actAs(caseA.buyer);
    expect(await answerOffer({}, formFor(caseA.buyerOfferId, "withdraw"))).toEqual({
      ok: true,
      message: "Offer withdrawn.",
    });

    // Case B: restricted seller cannot accept or insert, but CAN decline an open offer
    const caseB = await setupOpenOffer();
    await asSystem((tx) => tx`update restix.profiles set status = 'restricted' where id = ${caseB.seller.id}`);
    await actAs(caseB.seller);
    const acc = await answerOffer({}, formFor(caseB.buyerOfferId, "accept"));
    expect(acc.ok).toBeUndefined();
    expect(acc.error).toBeTruthy();
    expect(await outcome(asUser(caseB.seller.id, (tx) => tx`update restix.offers set status = 'accepted' where id = ${caseB.buyerOfferId}`))).toBe("42501");
    expect(await outcome(asUser(caseB.seller.id, (tx) => tx`insert into restix.offers (inquiry_id, from_user, amount_paise) values (${caseB.inquiryId}, ${caseB.seller.id}, 40000)`))).toBe("42501");
    expect(await makeOffer(caseB.seller.id, { inquiryId: caseB.inquiryId, amountPaise: 40000 })).toMatchObject({ ok: false });

    expect(await answerOffer({}, formFor(caseB.buyerOfferId, "decline"))).toEqual({
      ok: true,
      message: "Passed on that one.",
    });
  });
});

describe("suggestion approval alerts", () => {
  it("emails the student via alertStudent on approveSuggestion and linkSuggestion when email_alerts is true", async () => {
    const { suggestEvent, approveSuggestion, linkSuggestion, saveEvent } = await import("@/server/event-admin");
    const student = await makeUser();
    const quietStudent = await makeUser();
    const mod = await makeUser({ role: "moderator" });
    await asUser(student.id, (tx) => tx`update restix.profile_private set email_alerts = true where user_id = ${student.id}`);
    await asUser(quietStudent.id, (tx) => tx`update restix.profile_private set email_alerts = false where user_id = ${quietStudent.id}`);

    const startsAt = new Date(Date.now() + 7 * 86_400_000);

    // 1. approveSuggestion with email_alerts = true
    expect((await suggestEvent(student.id, {
      name: "Approve Alert Fest",
      startsAt,
      venue: "Main Lawn",
      category: "fest",
      details: null,
      ticketFormat: null,
      ticketTypes: [],
    })).ok).toBe(true);
    inbox.length = 0; // ignore admin alert from suggestEvent

    const [s1] = await asSystem((tx) => tx<{ id: string }[]>`select id from restix.event_suggestions where suggested_by = ${student.id} order by created_at desc limit 1`);
    const approved = await approveSuggestion(mod.id, s1.id, "Looks good");
    expect(approved).toMatchObject({ ok: true });
    expect(inbox.map((m) => m.to)).toEqual([student.email]);
    expect(inbox[0].body).toContain("Approve Alert Fest");

    // 2. linkSuggestion with email_alerts = true
    inbox.length = 0;
    expect((await suggestEvent(student.id, {
      name: "Linked Alert Fest",
      startsAt,
      venue: "Auditorium",
      category: "concert",
      details: null,
      ticketFormat: null,
      ticketTypes: [],
    })).ok).toBe(true);
    inbox.length = 0;

    const [s2] = await asSystem((tx) => tx<{ id: string }[]>`select id from restix.event_suggestions where suggested_by = ${student.id} and status = 'open' order by created_at desc limit 1`);
    const [{ collegeId }] = await asSystem((tx) => tx<{ collegeId: string }[]>`select college_id from restix.profiles where id = ${mod.id}`);
    const saved = await saveEvent(mod.id, collegeId, {
      name: "Linked Alert Fest",
      slug: `linked-alert-${randomUUID().slice(0, 6)}`,
      category: "concert",
      venue: "Auditorium",
      description: null,
      startsAt,
      endsAt: null,
      status: "scheduled",
      ticketFormat: null,
      transferPolicy: "allowed",
      policySource: null,
      ticketTypes: [],
      reason: "Edited before publishing",
    });
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      await linkSuggestion(mod.id, s2.id, saved.id);
    }
    expect(inbox.map((m) => m.to)).toEqual([student.email]);
    expect(inbox[0].body).toContain("Linked Alert Fest");

    // 3. No email when email_alerts = false
    inbox.length = 0;
    expect((await suggestEvent(quietStudent.id, {
      name: "Quiet Fest",
      startsAt,
      venue: "SAC",
      category: "party",
      details: null,
      ticketFormat: null,
      ticketTypes: [],
    })).ok).toBe(true);
    inbox.length = 0;
    const [s3] = await asSystem((tx) => tx<{ id: string }[]>`select id from restix.event_suggestions where suggested_by = ${quietStudent.id} order by created_at desc limit 1`);
    expect((await approveSuggestion(mod.id, s3.id, null)).ok).toBe(true);
    expect(inbox).toHaveLength(0);
  });
});

describe("date_tentative propagation", () => {
  it("propagates dateTentative: true across events and listings queries", async () => {
    const eventsMod = await import("@/server/events");
    const listingsMod = await import("@/server/listings");

    const seller = await makeUser();
    const viewer = await makeUser();
    const { eventId, ticketTypeId } = await makeEvent();
    const slug = `tentative-${randomUUID().slice(0, 8)}`;
    await asSystem((tx) => tx`
      update restix.events set slug = ${slug}, name = 'Tentative Fest 2027', date_tentative = true, is_fixture = false where id = ${eventId}`);
    const { listingId } = await makeListing(seller.id, { eventId, ticketTypeId });

    const upcoming = await eventsMod.listUpcomingEvents(viewer.id);
    expect(upcoming.find((e) => e.id === eventId)?.dateTentative).toBe(true);

    const bySlug = await eventsMod.getEventBySlug(viewer.id, slug);
    expect(bySlug?.dateTentative).toBe(true);

    const pub = await eventsMod.publicEventBySlug(slug);
    expect(pub?.dateTentative).toBe(true);

    const listable = await eventsMod.listableEvents(viewer.id);
    expect(listable.find((e) => e.id === eventId)?.dateTentative).toBe(true);

    const searchRes = await listingsMod.searchListings(viewer.id, { event: slug, sort: "newest", page: 1 } as never);
    expect(searchRes.items.find((l) => l.id === listingId)?.eventDateTentative).toBe(true);

    const detail = await listingsMod.getListing(viewer.id, listingId);
    expect(detail?.eventDateTentative).toBe(true);

    const mine = await listingsMod.myListings(seller.id);
    expect(mine.find((l) => l.id === listingId)?.eventDateTentative).toBe(true);
  });
});
