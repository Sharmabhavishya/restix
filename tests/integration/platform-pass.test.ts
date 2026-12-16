// Platform admins, the photo and audience an event request carries, and live pass codes
// (migration 20261216120000).
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { db, makeEvent, makeListing, makeUser, outcome } from "./helpers";

const { asUser, asSystem } = db;
let admin: typeof import("@/server/event-admin");
beforeAll(async () => { admin = await import("@/server/event-admin"); });

const otherCollege = () => asSystem(async (tx) => (await tx<{ id: string }[]>`
  insert into restix.colleges (slug, name, short_name) values (${`c-${randomUUID().slice(0, 8)}`}, 'Far College', 'FAR') returning id`)[0].id);
const makePlatform = async () => {
  const u = await makeUser({ role: "admin" });
  await asSystem((tx) => tx`update restix.admin_roles set platform = true where user_id = ${u.id}`);
  return u;
};
const soon = () => new Date(Date.now() + 5 * 86_400_000);

describe("platform admins", () => {
  it("approve a request from any college, with its photo and who it's open to; a college admin can't", async () => {
    const [far, near] = [await otherCollege(), await otherCollege()];
    const student = await makeUser({ collegeId: far });
    const localAdmin = await makeUser({ role: "admin" });
    const platform = await makePlatform();
    const sent = await admin.suggestEvent(student.id, { name: "Far Fest", startsAt: soon(), venue: "Far ground", category: "fest", details: null, ticketFormat: null, ticketTypes: [], photo: 2, audience: "selected", audienceCollegeIds: [near] });
    expect(sent.ok).toBe(true);
    expect((await admin.openSuggestions(localAdmin.id)).some((s) => s.name === "Far Fest")).toBe(false);
    const mine = (await admin.openSuggestions(platform.id)).find((s) => s.name === "Far Fest")!;
    expect(mine).toMatchObject({ college: "FAR", photo: 2, audience: "selected" });
    expect((await admin.approveSuggestion(localAdmin.id, mine.id, null)).ok).toBe(false);
    expect(await admin.approveSuggestion(platform.id, mine.id, null)).toMatchObject({ ok: true });
    const [event] = await asSystem((tx) => tx<{ collegeId: string; photo: number; invited: number }[]>`
      select e.college_id, e.photo, (select count(*)::int from restix.event_audience_colleges a where a.event_id = e.id and a.college_id = ${near}) as invited
      from restix.events e where e.name = 'Far Fest' order by e.created_at desc limit 1`);
    expect(event).toEqual({ collegeId: far, photo: 2, invited: 1 });
  });

  it("can't be made by a college admin, and a moderator of one college still sees only theirs", async () => {
    const a = await makeUser({ role: "admin" });
    const b = await makeUser();
    expect(await outcome(asUser(a.id, (tx) => tx`insert into restix.admin_roles (user_id, role, platform) values (${b.id}, 'admin', true)`))).toBe("42501");
    expect(await outcome(asUser(a.id, (tx) => tx`update restix.admin_roles set platform = true where user_id = ${a.id}`))).toBe("42501");
    const far = await otherCollege();
    const seller = await makeUser({ collegeId: far });
    const l = await makeListing(seller.id, { status: "draft", ...(await makeEvent({ collegeId: far })) });
    expect(await asUser(a.id, (tx) => tx`select 1 from restix.ticket_listings where id = ${l.listingId}`)).toHaveLength(0);
    expect(await asUser((await makePlatform()).id, (tx) => tx`select 1 from restix.ticket_listings where id = ${l.listingId}`)).toHaveLength(1);
  });
});

describe("request pictures", () => {
  it("are seen by the sender and moderators only, and become the cover on approval", async () => {
    const [student, nosy, mod] = [await makeUser(), await makeUser(), await makeUser({ role: "moderator" })];
    const cover = { image: Buffer.from("picture".repeat(20)), width: 10, height: 10, blur: "data:image/webp;base64,AAAA" };
    await admin.suggestEvent(student.id, { name: "Pic Night", startsAt: soon(), venue: "Hall", category: "party", details: null, ticketFormat: null, ticketTypes: [] }, cover);
    const s = (await admin.openSuggestions(mod.id)).find((x) => x.name === "Pic Night")!;
    expect(s.hasCover).toBe(true);
    expect(await admin.suggestionCover(nosy.id, s.id)).toBeNull();
    expect((await admin.suggestionCover(student.id, s.id))?.toString()).toBe("picture".repeat(20));
    expect((await admin.approveSuggestion(mod.id, s.id, null)).ok).toBe(true);
    const [c] = await asSystem((tx) => tx<{ image: Buffer }[]>`select c.image from restix.event_covers c join restix.events e on e.id = c.event_id where e.name = 'Pic Night'`);
    expect(Buffer.from(c.image).toString()).toBe("picture".repeat(20));
    expect(await admin.suggestionCover(mod.id, s.id)).toBeNull();
  });
});

describe("a stall", () => {
  it("shows one person's live tickets, and only those the viewer may see", async () => {
    const { stallOf, sellerAction } = await import("@/server/listings");
    const [seller, buyer] = [await makeUser(), await makeUser()];
    const a = await makeListing(seller.id), b = await makeListing(seller.id);
    await makeListing((await makeUser()).id); // somebody else's
    expect((await stallOf(buyer.id, seller.id)).map((l) => l.id).sort()).toEqual([a.listingId, b.listingId].sort());
    const [{ version }] = await asUser(seller.id, (tx) => tx<{ version: number }[]>`select version from restix.ticket_listings where id = ${b.listingId}`);
    await sellerAction(seller.id, b.listingId, version, "pause");
    expect((await stallOf(buyer.id, seller.id)).map((l) => l.id)).toEqual([a.listingId]);
    const [goa] = await db.asSystem((tx) => tx<{ id: string }[]>`select id from restix.colleges where slug = 'bits-goa'`);
    const outsider = await makeUser();
    await db.asSystem((tx) => tx`update restix.profiles set college_id = ${goa.id} where id = ${outsider.id}`);
    expect(await stallOf(outsider.id, seller.id)).toEqual([]); // a college event stays in its college
  });
});

describe("changing only the price", () => {
  it("keeps everything else, drops a deal that stopped being one, and is the seller's alone", async () => {
    const { changePrice } = await import("@/server/listings");
    const [seller, other] = [await makeUser(), await makeUser()];
    const { listingId } = await makeListing(seller.id);
    await db.asSystem((tx) => tx`update restix.ticket_listings set quantity = 4, asking_price_paise = 80000, bulk_min_quantity = 3, bulk_price_paise = 60000, meetup_area = 'Main gate', version = version + 1 where id = ${listingId}`);
    const read = async () => (await asUser(seller.id, (tx) => tx<{ version: number; ask: number; bulk: number | null; meet: string; quantity: number }[]>`select version, asking_price_paise as ask, bulk_price_paise as bulk, meetup_area as meet, quantity from restix.ticket_listings where id = ${listingId}`))[0];
    const v = (await read()).version;
    expect(await changePrice(other.id, listingId, v, 10000)).toMatchObject({ ok: false });
    expect(await changePrice(seller.id, listingId, v, 70000)).toMatchObject({ ok: true });
    expect(await read()).toMatchObject({ ask: 70000, bulk: 60000, meet: "Main gate", quantity: 4 });
    expect(await changePrice(seller.id, listingId, v, 65000)).toMatchObject({ ok: false }); // an old page
    expect(await changePrice(seller.id, listingId, v + 1, 50000)).toMatchObject({ ok: true });
    expect(await read()).toMatchObject({ ask: 50000, bulk: null });
  });
});
