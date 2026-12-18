// The person who runs ResTix sees and acts on everyone, and nobody in the app can act on them
// (migration 20261216180000, scripts/owner.ts).
import { randomUUID } from "node:crypto";
import { inject } from "vitest";
import postgres from "postgres";
import { afterEach, describe, expect, it } from "vitest";
import { makeOwner } from "../../scripts/owner";
import { db, giveNumber, makeEvent, makeListing, makeUser, outcome } from "./helpers";

const { asUser, asSystem } = db;
const admin = () => import("@/server/admin");
const moderation = () => import("@/server/moderation");
const farCollege = () => asSystem(async (tx) => (await tx<{ id: string }[]>`
  insert into restix.colleges (slug, name, short_name) values (${`o-${randomUUID().slice(0, 8)}`}, 'Far College', 'FAR') returning id`)[0].id);
const makeBoss = async () => {
  const u = await makeUser({ role: "admin" });
  await asSystem((tx) => tx`update restix.admin_roles set platform = true where user_id = ${u.id}`);
  return u;
};
const why = "a good reason";

describe("the person who runs ResTix", () => {
  it("sees a new student of any college in the list and what they did; a college admin doesn't", async () => {
    const { listAccounts, person } = await admin();
    const [boss, local] = [await makeBoss(), await makeUser({ role: "admin" })];
    const student = await makeUser({ collegeId: await farCollege() });
    const buyer = await makeUser();
    const l = await makeListing(student.id);
    await asSystem((tx) => tx`insert into restix.inquiries (listing_id, buyer_id, seller_id, quantity_requested, message) values (${l.listingId}, ${buyer.id}, ${student.id}, 1, 'private words')`);
    const look = (id: string) => listAccounts(id, { q: student.email, show: "all", page: 1 });
    expect((await look(boss.id)).rows).toMatchObject([{ id: student.id, college: "FAR" }]);
    expect((await look(local.id)).total).toBe(0);
    const seen = (await person(boss.id, student.id))!;
    expect(seen.listings).toHaveLength(1);
    expect(seen.deals).toMatchObject([{ side: "selling", otherId: buyer.id, status: "pending" }]);
    expect(JSON.stringify(seen)).not.toContain("private words");
    expect(await person(local.id, student.id)).toBeNull();
    expect(await asUser(buyer.id, (tx) => tx`select * from restix.account_activity(${student.id})`)).toHaveLength(0);
    expect(await asUser(boss.id, (tx) => tx`select * from restix.account_activity(${student.id})`)).toHaveLength(1);
    expect(await person(student.id, buyer.id)).toBeNull();
  });

  it("can act on team members, their own tickets and reports about themselves; others still can't", async () => {
    const { moderateListing, moderateUser, setRole, updateReport } = await moderation();
    const [boss, local, mod, student] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser({ role: "moderator" }), await makeUser()];
    expect((await setRole(local.id, { userId: student.id, role: "admin", reason: why })).ok).toBe(false);
    expect((await setRole(boss.id, { userId: student.id, role: "admin", reason: why })).ok).toBe(true);
    expect((await moderateUser(local.id, { userId: mod.id, action: "suspend", reason: why })).ok).toBe(false);
    expect((await moderateUser(boss.id, { userId: mod.id, action: "suspend", reason: why })).ok).toBe(true);
    for (const [who, ok] of [[boss, true], [local, false]] as const) {
      const l = await makeListing(who.id);
      expect((await moderateListing(who.id, { listingId: l.listingId, action: "remove", reason: why })).ok).toBe(ok);
      const [r] = await asSystem((tx) => tx<{ id: string }[]>`insert into restix.reports (reporter_id, reported_user_id, reason) values (${mod.id}, ${who.id}, 'other') returning id`);
      expect((await updateReport(who.id, { reportId: r.id, status: "dismissed", note: why })).ok).toBe(ok);
    }
  });

  it("can't be demoted, restricted or deleted by a college admin, in the app or straight in the database", async () => {
    const { deleteStudent } = await import("@/server/owner");
    const { moderateUser, setRole } = await moderation();
    const [boss, other, local] = [await makeBoss(), await makeBoss(), await makeUser({ role: "admin" })];
    expect((await setRole(local.id, { userId: boss.id, role: null, reason: why })).ok).toBe(false);
    expect((await moderateUser(local.id, { userId: boss.id, action: "suspend", reason: why })).ok).toBe(false);
    expect(await outcome(asUser(local.id, (tx) => tx`delete from restix.admin_roles where user_id = ${boss.id}`))).toBe("42501");
    expect(await outcome(asUser(local.id, (tx) => tx`update restix.profiles set status = 'suspended' where id = ${boss.id}`))).toBe("42501");
    expect((await deleteStudent(other.id, { userId: boss.id, confirmName: "x", reason: why })).ok).toBe(false);
    const [row] = await asSystem((tx) => tx`select 1 from restix.admin_roles where user_id = ${boss.id} and platform`);
    expect(row).toBeTruthy();
  });

  it("deletes an account only with its name typed back, and keeps the reason", async () => {
    const { deleteStudent } = await import("@/server/owner");
    const [boss, local, student] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser()];
    await makeListing(student.id, await makeEvent());
    const name = `User ${student.id.slice(0, 4)}`;
    expect((await deleteStudent(local.id, { userId: student.id, confirmName: name, reason: why })).ok).toBe(false);
    expect((await deleteStudent(boss.id, { userId: student.id, confirmName: "wrong", reason: why })).ok).toBe(false);
    expect((await deleteStudent(boss.id, { userId: student.id, confirmName: name, reason: why })).ok).toBe(true);
    const [left] = await asSystem((tx) => tx<{ people: number; logged: number }[]>`
      select (select count(*)::int from restix.profiles where id = ${student.id}) as people,
             (select count(*)::int from restix.moderation_actions where actor_id = ${boss.id} and action = 'delete_user' and reason = ${why}) as logged`);
    expect(left).toEqual({ people: 0, logged: 1 });
  });
});

describe("the control room", () => {
  const open = { sellingOn: true, requestsOn: true, joiningOn: true, emailsOn: true, notice: null };
  afterEach(async () => {
    await asSystem((tx) => tx`update restix.site_settings set selling_on = true, requests_on = true, joining_on = true, emails_on = true, notice = null`);
    (await import("@/server/site-settings")).forgetSiteSettings();
  });

  it("pauses selling, requests and joining for students, in the database too, and only the owner can", async () => {
    const { saveSiteSettings } = await import("@/server/owner");
    const { completeSignIn } = await import("@/server/auth/complete-sign-in");
    const { sendInquiry } = await import("@/server/inquiries");
    const [boss, local, student] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser()];
    const l = await makeListing(boss.id); const draft = await makeListing(student.id, { status: "draft" });
    expect((await saveSiteSettings(local.id, open)).ok).toBe(false);
    expect((await saveSiteSettings(boss.id, { ...open, sellingOn: false, requestsOn: false, joiningOn: false, notice: "back soon" })).ok).toBe(true);
    expect(await outcome(asUser(student.id, (tx) => tx`update restix.ticket_listings set status = 'active', version = version + 1 where id = ${draft.listingId}`))).toBe("RX001");
    expect(await sendInquiry(student.id, { listingId: l.listingId, quantity: 1, message: "hi, is it still there?" })).toMatchObject({ ok: false, error: expect.stringContaining("paused") });
    expect(await outcome(asUser(student.id, (tx) => tx`select * from restix.site_settings`))).toBe("42501");
    const id = randomUUID(); const email = `late-${id.slice(0, 8)}@snu.edu.in`;
    await asSystem((tx) => tx`insert into auth.users (id, email, email_confirmed_at) values (${id}, ${email}, now())`);
    expect(await completeSignIn({ id, email, emailVerified: true })).toEqual({ ok: false, reason: "joining_paused" });
    expect(await completeSignIn({ id: student.id, email: student.email, emailVerified: true })).toMatchObject({ ok: true });
  });

  it("lets only the owner change or delete a ticket, stop a deal and move a student", async () => {
    const o = await import("@/server/owner");
    const [boss, local, seller, buyer] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser(), await makeUser()];
    const l = await makeListing(seller.id);
    const [i] = await asSystem((tx) => tx<{ id: string }[]>`insert into restix.inquiries (listing_id, buyer_id, seller_id, quantity_requested, message) values (${l.listingId}, ${buyer.id}, ${seller.id}, 1, 'hello there') returning id`);
    const far = await farCollege();
    const all = (who: string) => [
      () => o.editListing(who, { listingId: l.listingId, pricePaise: 45000, quantity: 2, clearNotes: false, reason: why }),
      () => o.closeDeal(who, { inquiryId: i.id, reason: why }),
      () => o.editStudent(who, { userId: seller.id, collegeId: far, name: "Seller Moved", number: "", reason: why }),
    ];
    for (const go of all(local.id)) expect((await go()).ok).toBe(false);
    for (const go of all(boss.id)) expect(await go()).toMatchObject({ ok: true });
    const [now] = await asSystem((tx) => tx`select l.asking_price_paise, l.quantity, l.status_reason, i.status, p.college_id from restix.ticket_listings l
      join restix.inquiries i on i.listing_id = l.id join restix.profiles p on p.id = l.seller_id where l.id = ${l.listingId}`);
    expect(now).toMatchObject({ askingPricePaise: 45000, quantity: 2, statusReason: `Changed by ResTix: ${why}`, status: "closed", collegeId: far });
    expect((await o.deleteListing(local.id, { listingId: l.listingId, reason: why })).ok).toBe(false);
    expect((await o.deleteListing(boss.id, { listingId: l.listingId, reason: why })).ok).toBe(true);
    const [{ n }] = await asSystem((tx) => tx<{ n: number }[]>`select count(*)::int as n from restix.moderation_actions where actor_id = ${boss.id}`);
    expect(n).toBe(4);
  });

  it("lets the owner change anyone's name and number, keeping one number per account", async () => {
    const { editStudent } = await import("@/server/owner");
    const [boss, local, a, b] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser(), await makeUser()];
    const [{ collegeId }] = await asSystem((tx) => tx<{ collegeId: string }[]>`select college_id from restix.profiles where id = ${a.id}`);
    await giveNumber(b.id, "+919811100301");
    const edit = (who: string, name: string, number: string) => editStudent(who, { userId: a.id, collegeId, name, number, reason: why });
    const row = async () => (await asSystem((tx) => tx<{ displayName: string; whatsappNumber: string | null }[]>`
      select p.display_name, pp.whatsapp_number from restix.profiles p join restix.profile_private pp on pp.user_id = p.id where p.id = ${a.id}`))[0];
    expect((await edit(local.id, "Riya Sharma", "98111 00302")).ok).toBe(false);
    expect(await edit(boss.id, "Riya Sharma", "98111 00302")).toMatchObject({ ok: true });
    expect(await row()).toEqual({ displayName: "Riya Sharma", whatsappNumber: "+919811100302" });
    expect(await edit(boss.id, "Riya Sharma", "+919811100301")).toMatchObject({ ok: false, error: expect.stringContaining("another ResTix account") });
    expect(await edit(boss.id, "Riya Sharma", "12345")).toMatchObject({ ok: false, error: expect.stringContaining("isn't a phone number") });
    expect(await edit(boss.id, "R", "")).toMatchObject({ ok: false, error: expect.stringContaining("2 to 40") });
    expect(await edit(boss.id, "Riya Sharma", "")).toMatchObject({ ok: true });
    expect(await row()).toEqual({ displayName: "Riya Sharma", whatsappNumber: null });
    // Signing in again doesn't put the Google name back over the owner's.
    const { completeSignIn } = await import("@/server/auth/complete-sign-in");
    expect(await completeSignIn({ id: a.id, email: a.email, emailVerified: true, fullName: "Google Name" })).toMatchObject({ ok: true });
    expect((await row()).displayName).toBe("Riya Sharma");
  });

  it("opens a whole conversation for the owner only, and logs it once", async () => {
    const { dealProof } = await import("@/server/owner");
    const [boss, local, seller, buyer] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser(), await makeUser()];
    const l = await makeListing(seller.id);
    const [i] = await asSystem((tx) => tx<{ id: string }[]>`insert into restix.inquiries (listing_id, buyer_id, seller_id, quantity_requested, message) values (${l.listingId}, ${buyer.id}, ${seller.id}, 1, 'I will pay after I see it') returning id`);
    for (const other of [local, seller, buyer]) expect(await dealProof(other.id, i.id)).toBeNull();
    const got = await dealProof(boss.id, i.id);
    expect(got).toMatchObject({ buyer: { id: buyer.id, email: buyer.email }, seller: { id: seller.id }, steps: [{ by: "buyer", kind: "message", text: "I will pay after I see it" }] });
    await dealProof(boss.id, i.id);
    expect(await asSystem((tx) => tx`select 1 from restix.moderation_actions where action = 'read_deal' and metadata->>'inquiryId' = ${i.id}`)).toHaveLength(1);
  });

  it("gives an address in OWNER_EMAILS the role when Google confirms it, and nobody else", async () => {
    const { completeSignIn } = await import("@/server/auth/complete-sign-in");
    const { env } = await import("@/server/env");
    const id = randomUUID(); const email = `chief.${id.slice(0, 8)}@gmail.com`;
    env().ownerEmails.push(email); env().testEmails.push(email);
    const role = () => asSystem((tx) => tx`select role, platform from restix.admin_roles where user_id = ${id}`);
    try {
      await asSystem((tx) => tx`insert into auth.users (id, email, email_confirmed_at) values (${id}, ${email}, now())`);
      expect((await completeSignIn({ id, email, emailVerified: false })).ok).toBe(false);
      expect(await role()).toHaveLength(0);
      expect((await completeSignIn({ id, email, emailVerified: true })).ok).toBe(true);
      expect(await role()).toMatchObject([{ role: "admin", platform: true }]);
      expect((await completeSignIn({ id, email, emailVerified: true })).ok).toBe(true); // again: no error, no second entry
      expect(await asSystem((tx) => tx`select 1 from restix.moderation_actions where user_id = ${id}`)).toHaveLength(1);
    } finally { env().ownerEmails.pop(); env().testEmails.pop(); }
  });
});

describe("clean slate", () => {
  it("takes every ticket down for the owner only, after the phrase, and the launch step only testers' and only once", async () => {
    const { takeDownEverything } = await import("@/server/owner");
    const { launchCleanup } = await import("../../scripts/launch-cleanup");
    const [boss, local, tester, real] = [await makeBoss(), await makeUser({ role: "admin" }), await makeUser(), await makeUser()];
    const t = await makeListing(tester.id); const r = await makeListing(real.id);
    const status = async (id: string) => (await asSystem((tx) => tx<{ status: string }[]>`select status from restix.ticket_listings where id = ${id}`))[0].status;
    const sql = postgres(inject("databaseUrl"), { max: 1, prepare: false });
    const undo = new Error("undo");
    try {
      await sql.begin(async (tx) => {
        const once = { begin: (fn: (t: typeof tx) => unknown) => fn(tx) } as unknown as postgres.Sql;
        await tx`delete from restix_meta.migrations where name = 'once:launch-cleanup'`;
        expect(await launchCleanup(once, tester.email)).toMatch(/^1 test tickets taken down/);
        expect(await launchCleanup(once, tester.email)).toBe("already done");
        expect((await tx`select status from restix.ticket_listings where id in (${t.listingId}, ${r.listingId}) order by status`).map((x) => x.status)).toEqual(["active", "removed"]);
        throw undo;
      });
    } catch (e) { if (e !== undo) throw e; } finally { await sql.end(); }
    expect((await takeDownEverything(local.id, { confirm: "take down every ticket", reason: why })).ok).toBe(false);
    expect((await takeDownEverything(boss.id, { confirm: "take down", reason: why })).ok).toBe(false);
    expect(await status(r.listingId)).toBe("active");
    // Its success isn't run here: it would take down the tickets of every other test running at the same time.
  });
});

describe("the release step", () => {
  it("promotes the only admin once, and chooses nobody when there are several", async () => {
    const [a, b] = [await makeUser({ role: "admin" }), await makeUser({ role: "admin" })];
    const sql = postgres(inject("databaseUrl"), { max: 1, prepare: false });
    const undo = new Error("undo");
    try {
      await sql.begin(async (tx) => {
        const step = () => makeOwner({ begin: (fn: (t: typeof tx) => unknown) => fn(tx) } as unknown as postgres.Sql);
        await tx`delete from restix.admin_roles where user_id not in ${tx([a.id, b.id])}`;
        expect(await step()).toContain("2 admins");
        await tx`delete from restix.admin_roles where user_id = ${b.id}`;
        expect(await step()).toContain("now runs every college");
        expect(await tx`select user_id from restix.admin_roles where platform`).toMatchObject([{ user_id: a.id }]);
        expect(await step()).toBe("already set");
        throw undo; // other tests share this database
      });
    } catch (e) { if (e !== undo) throw e; } finally { await sql.end(); }
  });
});

describe("a new account", () => {
  it("starts with email alerts on", async () => {
    const { completeSignIn } = await import("@/server/auth/complete-sign-in");
    const id = randomUUID(); const email = `new-${id.slice(0, 8)}@snu.edu.in`;
    await asSystem((tx) => tx`insert into auth.users (id, email, email_confirmed_at) values (${id}, ${email}, now())`);
    expect(await completeSignIn({ id, email, emailVerified: true, fullName: "New Person" })).toMatchObject({ ok: true, isNew: true });
    expect(await asSystem((tx) => tx`select email_alerts from restix.profile_private where user_id = ${id}`)).toMatchObject([{ emailAlerts: true }]);
  });
});
