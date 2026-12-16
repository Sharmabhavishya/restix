// The person who runs ResTix sees and acts on everyone, and nobody in the app can act on them
// (migration 20261216180000, scripts/owner.ts).
import { randomUUID } from "node:crypto";
import { inject } from "vitest";
import postgres from "postgres";
import { describe, expect, it } from "vitest";
import { makeOwner } from "../../scripts/owner";
import { db, makeEvent, makeListing, makeUser, outcome } from "./helpers";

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
    const { deleteStudent } = await admin();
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
    const { deleteStudent } = await admin();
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
