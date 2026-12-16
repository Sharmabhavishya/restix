// Events open to other colleges (audience) and listings limited to chosen colleges
// (listing_buyer_colleges), migration 20261215090000.
import { describe, expect, it } from "vitest";
import { college, db, makeEvent, makeListing, makeUser, outcome } from "./helpers";

const events = await import("@/server/events");
const listings = await import("@/server/listings");
const inquiries = await import("@/server/inquiries");
const moderation = await import("@/server/moderation");
const admin = await import("@/server/event-admin");

const MSG = "Hey, is this still available?";
const collegeId = async (slug: string) => (await db.asSystem((tx) => tx<{ id: string }[]>`select id from restix.colleges where slug = ${slug}`))[0].id;
const slugOf = async (eventId: string) => (await db.asSystem((tx) => tx<{ slug: string }[]>`select slug from restix.events where id = ${eventId}`))[0].slug;
const statusOf = async (listingId: string) => (await db.asSystem((tx) => tx<{ status: string }[]>`select status from restix.ticket_listings where id = ${listingId}`))[0].status;
const setAudience = (eventId: string, audience: string, invited: string[] = []) => db.asSystem(async (tx) => {
  await tx`update restix.events set audience = ${audience} where id = ${eventId}`;
  await tx`delete from restix.event_audience_colleges where event_id = ${eventId}`;
  for (const c of invited) await tx`insert into restix.event_audience_colleges (event_id, college_id) values (${eventId}, ${c})`;
});
const ask = (buyerId: string, listingId: string) =>
  inquiries.sendInquiry(buyerId, { listingId, quantity: 1, message: MSG, shareWhatsapp: false, whatsapp: null });
const input = (eventId: string, ticketTypeId: string, over: Record<string, unknown> = {}) => ({
  eventId, ticketTypeId, format: "wristband" as const, quantity: 1, askingPrice: 50000, originalPrice: 50000,
  priceNegotiable: false, bulkMinQuantity: null, bulkPrice: null, handoverMethod: "in_person" as const, meetupArea: null,
  handoverNotes: null, sellerNotes: null, expiresAt: null, ...over,
});

async function world() {
  const host = await college();
  const goa = await collegeId("bits-goa");
  const madras = await collegeId("iit-madras");
  const hostSeller = await makeUser();
  const hostBuyer = await makeUser();
  const goaStudent = await makeUser({ collegeId: goa });
  const madrasStudent = await makeUser({ collegeId: madras });
  const { listingId, eventId, ticketTypeId } = await makeListing(hostSeller.id);
  return { host, goa, madras, hostSeller, hostBuyer, goaStudent, madrasStudent, listingId, eventId, ticketTypeId };
}

describe("an event for its own college only (the default)", () => {
  it("is invisible to other colleges, and they can't ask for or sell its tickets", async () => {
    const w = await world();
    expect(await events.getEventBySlug(w.goaStudent.id, await slugOf(w.eventId))).toBeNull();
    expect(await listings.getListing(w.goaStudent.id, w.listingId)).toBeNull();
    expect(await ask(w.goaStudent.id, w.listingId)).toMatchObject({ ok: false });
    expect(await listings.createListing(w.goaStudent.id, input(w.eventId, w.ticketTypeId), "publish")).toMatchObject({ ok: false });
  });
});

describe("an event open to every college", () => {
  it("lets students from another college see it, ask for tickets, and sell their own", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    const seen = await events.getEventBySlug(w.goaStudent.id, await slugOf(w.eventId));
    expect(seen).toMatchObject({ audience: "all", hostCollege: "TC" });
    expect(await listings.getListing(w.goaStudent.id, w.listingId)).toMatchObject({ id: w.listingId, sellerCollege: "TC" });
    expect(await ask(w.goaStudent.id, w.listingId)).toEqual({ ok: true });
    // A Goa student sells for it; the host college sees the listing with the seller's college.
    const sold = await listings.createListing(w.goaStudent.id, input(w.eventId, w.ticketTypeId), "publish");
    expect(sold).toMatchObject({ ok: true });
    const goaListing = (sold as { id: string }).id;
    expect(await listings.getListing(w.hostBuyer.id, goaListing)).toMatchObject({ sellerCollege: "BITS Goa" });
    expect(await listings.getListing(w.hostSeller.id, w.listingId)).toMatchObject({ sellerCollege: null });
  });

  it("keeps moderation with the host college, also for a seller from another college", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    const goaListing = ((await listings.createListing(w.goaStudent.id, input(w.eventId, w.ticketTypeId), "publish")) as { id: string }).id;
    const hostMod = await makeUser({ role: "moderator" });
    const goaMod = await makeUser({ role: "moderator", collegeId: w.goa });
    expect(await moderation.moderateListing(goaMod.id, { listingId: goaListing, action: "hide", reason: "Not our event" })).toMatchObject({ ok: false });
    expect(await moderation.moderateListing(hostMod.id, { listingId: goaListing, action: "hide", reason: "Suspicious price" })).toEqual({ ok: true });
    expect(await statusOf(goaListing)).toBe("removed");
  });

  it("sends a report about a listing to the host college", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    expect(await moderation.submitReport(w.goaStudent.id, { listingId: w.listingId, reason: "scam", details: "Asked to pay first" })).toMatchObject({ ok: true });
    const [r] = await db.asSystem((tx) => tx<{ collegeId: string }[]>`select college_id from restix.reports where listing_id = ${w.listingId}`);
    expect(r.collegeId).toBe(w.host);
  });
});

describe("an event open to chosen colleges", () => {
  it("includes only the invited colleges", async () => {
    const w = await world();
    await setAudience(w.eventId, "selected", [w.madras]);
    expect(await listings.getListing(w.madrasStudent.id, w.listingId)).not.toBeNull();
    expect(await listings.getListing(w.goaStudent.id, w.listingId)).toBeNull();
    expect(await ask(w.goaStudent.id, w.listingId)).toMatchObject({ ok: false });
    expect(await ask(w.madrasStudent.id, w.listingId)).toEqual({ ok: true });
  });
});

describe("a listing for chosen colleges only", () => {
  it("shows the listing only to students of those colleges", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    const made = await listings.createListing(w.hostSeller.id, input(w.eventId, w.ticketTypeId, { buyerScope: "only", buyerCollegeIds: [w.madras] }), "publish");
    const id = (made as { id: string }).id;
    expect(await listings.getListing(w.hostSeller.id, id)).toMatchObject({ buyerCollegeNames: ["IIT Madras"] });
    expect(await listings.getListing(w.madrasStudent.id, id)).not.toBeNull();
    expect(await listings.getListing(w.goaStudent.id, id)).toBeNull();
    expect(await listings.getListing(w.hostBuyer.id, id)).toBeNull(); // even the seller's own college
    expect(await ask(w.goaStudent.id, id)).toMatchObject({ ok: false });
    expect(await ask(w.madrasStudent.id, id)).toEqual({ ok: true });
  });

  it("only keeps colleges the event is open to, and refuses others in the database too", async () => {
    const w = await world();
    await setAudience(w.eventId, "selected", [w.madras]);
    const made = await listings.createListing(w.hostSeller.id, input(w.eventId, w.ticketTypeId, { buyerScope: "only", buyerCollegeIds: [w.goa, w.madras] }), "publish");
    const id = (made as { id: string }).id;
    expect((await listings.getListing(w.hostSeller.id, id))!.buyerCollegeNames).toEqual(["IIT Madras"]);
    expect(await outcome(db.asUser(w.hostSeller.id, (tx) => tx`
      insert into restix.listing_buyer_colleges (listing_id, college_id) values (${id}, ${w.goa})`))).toBe("42501");
    // Another student can't set a filter on someone else's listing.
    expect(await outcome(db.asUser(w.hostBuyer.id, (tx) => tx`
      insert into restix.listing_buyer_colleges (listing_id, college_id) values (${id}, ${w.host})`))).toBe("42501");
  });

  it("can be cleared on edit, and an edit without the field leaves it alone", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    const id = ((await listings.createListing(w.hostSeller.id, input(w.eventId, w.ticketTypeId, { buyerScope: "only", buyerCollegeIds: [w.madras] }), "publish")) as { id: string }).id;
    const version = async () => (await db.asSystem((tx) => tx<{ version: number }[]>`select version from restix.ticket_listings where id = ${id}`))[0].version;
    expect(await listings.updateListing(w.hostSeller.id, id, await version(), input(w.eventId, w.ticketTypeId, { askingPrice: 45000 }))).toMatchObject({ ok: true });
    expect((await listings.getListing(w.hostSeller.id, id))!.buyerCollegeNames).toEqual(["IIT Madras"]);
    expect(await listings.updateListing(w.hostSeller.id, id, await version(), input(w.eventId, w.ticketTypeId, { buyerScope: "any" }))).toMatchObject({ ok: true });
    expect((await listings.getListing(w.hostSeller.id, id))!.buyerCollegeNames).toEqual([]);
    expect(await listings.getListing(w.goaStudent.id, id)).not.toBeNull();
  });
});

describe("moderators setting who can buy", () => {
  it("saves the audience, and narrowing it pauses outside sellers and closes their students' waiting requests", async () => {
    const w = await world();
    const hostMod = await makeUser({ role: "moderator" });
    const form = (over: Record<string, unknown>) => ({
      name: "Open Fest", slug: `open-fest-${w.eventId.slice(0, 6)}`, category: "fest" as const, venue: null, description: null,
      startsAt: new Date(Date.now() + 10 * 86_400_000), endsAt: null, status: "scheduled" as const, transferPolicy: "allowed" as const,
      policySource: null, ticketFormat: null, ticketTypes: [], reason: "Opened to other colleges", ...over,
    });
    expect(await admin.saveEvent(hostMod.id, w.host, form({ audience: "all" }), w.eventId)).toMatchObject({ ok: true });
    const goaListing = ((await listings.createListing(w.goaStudent.id, input(w.eventId, w.ticketTypeId), "publish")) as { id: string }).id;
    expect(await ask(w.goaStudent.id, w.listingId)).toEqual({ ok: true });
    // Back to "own college only".
    expect(await admin.saveEvent(hostMod.id, w.host, form({ audience: "college" }), w.eventId)).toMatchObject({ ok: true });
    expect(await statusOf(goaListing)).toBe("paused");
    const [req] = await db.asSystem((tx) => tx<{ status: string }[]>`
      select status from restix.inquiries where listing_id = ${w.listingId} and buyer_id = ${w.goaStudent.id}`);
    expect(req.status).toBe("closed");
    expect(await statusOf(w.listingId)).toBe("active"); // the host seller's listing is untouched
  });

  it("won't let a moderator from another college edit or even open the event", async () => {
    const w = await world();
    await setAudience(w.eventId, "all");
    const goaMod = await makeUser({ role: "moderator", collegeId: w.goa });
    expect(await admin.eventForEdit(goaMod.id, w.eventId)).toBeNull();
    const r = await admin.saveEvent(goaMod.id, w.goa, {
      name: "Taken over", slug: await slugOf(w.eventId), category: "fest", venue: null, description: null,
      startsAt: new Date(Date.now() + 5 * 86_400_000), endsAt: null, status: "scheduled", transferPolicy: "allowed",
      policySource: null, ticketFormat: null, ticketTypes: [], reason: "Trying", audience: "college",
    }, w.eventId);
    expect(r).toMatchObject({ ok: false });
  });
});

describe("seller track record across colleges", () => {
  it("is visible to a student who can see one of the seller's listings, and to nobody else outside the college", async () => {
    const w = await world();
    expect(await listings.sellerStats(w.goaStudent.id, w.hostSeller.id)).toEqual({ handovers: 0, replies: 0, medianReplyMinutes: null });
    await setAudience(w.eventId, "all");
    await ask(w.goaStudent.id, w.listingId);
    const [inq] = (await inquiries.inbox(w.hostSeller.id)).filter((r) => r.listingId === w.listingId);
    await inquiries.respondToInquiry(w.hostSeller.id, { inquiryId: inq.id, decision: "accept", shareWhatsapp: false, note: "Gate 2" });
    expect((await listings.sellerStats(w.goaStudent.id, w.hostSeller.id)).replies).toBe(1);
    expect((await listings.sellerStats(w.madrasStudent.id, w.hostSeller.id)).replies).toBe(1); // "all": Madras sees it too
  });
});

describe("events listed for a student", () => {
  it("include open events from other colleges, marked with the host college", async () => {
    const w = await world();
    const { eventId: closed } = await makeEvent();
    await setAudience(w.eventId, "all");
    const list = await events.listUpcomingEvents(w.goaStudent.id);
    expect(list.find((e) => e.id === w.eventId)).toMatchObject({ hostCollege: "TC" });
    expect(list.find((e) => e.id === closed)).toBeUndefined();
    const own = await events.listUpcomingEvents(w.hostBuyer.id);
    expect(own.find((e) => e.id === w.eventId)).toMatchObject({ hostCollege: null });
  });
});
