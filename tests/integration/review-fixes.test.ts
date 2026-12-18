// App-level regressions for the security review of 27 Oct 2026.
import { describe, expect, it } from "vitest";
import { db, makeEvent, makeListing, makeUser } from "./helpers";

const listings = await import("@/server/listings");
const moderation = await import("@/server/moderation");
const profile = await import("@/server/profile");

const input = (eventId: string, ticketTypeId: string, over: Record<string, unknown> = {}) => ({
  eventId, ticketTypeId, format: "wristband" as const, quantity: 1, askingPrice: 45_000, originalPrice: 50_000,
  priceNegotiable: false, bulkMinQuantity: null, bulkPrice: null, handoverMethod: "in_person" as const, meetupArea: null, handoverNotes: null,
  sellerNotes: null, expiresAt: null, ...over,
});

describe("security review fixes", () => {
  it("caps face-value listings at the ticket's published face value", async () => {
    const seller = await makeUser();
    const ev = await makeEvent({ policy: "face_value_only" }); // face value 50000
    const r = await listings.createListing(seller.id, input(ev.eventId, ev.ticketTypeId, { askingPrice: 90_000, originalPrice: 90_000 }), "publish");
    expect(r).toMatchObject({ ok: false });
  });

  it("sends a rejected listing back to review when republished", async () => {
    const seller = await makeUser();
    const { listingId } = await makeListing(seller.id, { status: "rejected" });
    const v = (await listings.getListing(seller.id, listingId))!.version;
    expect(await listings.sellerAction(seller.id, listingId, v, "publish")).toMatchObject({ ok: true });
    expect((await listings.getListing(seller.id, listingId))!.status).toBe("pending_review");
  });

  it("refuses a moderator approval for a version they didn't see", async () => {
    const seller = await makeUser();
    const mod = await makeUser({ role: "moderator" });
    const { listingId } = await makeListing(seller.id, { status: "pending_review" });
    const r = await moderation.moderateListing(mod.id, { listingId, action: "approve", reason: "looks fine", version: 99 });
    expect(r).toMatchObject({ ok: false });
  });

  it("pauses a restricted seller's live listings and links their appeal to the decision", async () => {
    const seller = await makeUser();
    const mod = await makeUser({ role: "moderator" });
    const { listingId } = await makeListing(seller.id);
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "restrict", reason: "Repeated reports" })).toEqual({ ok: true });
    expect((await listings.getListing(seller.id, listingId))!.status).toBe("paused");
    expect(await moderation.submitAppeal(seller.id, { message: "I think this was a mistake, please check." })).toMatchObject({ ok: true });
    const [appeal] = (await moderation.openAppeals(mod.id)).filter((a) => a.userId === seller.id);
    expect(appeal.actionName).toBe("restrict_user");
  });

  it("closes an account with an open report against it, and keeps it", async () => {
    const seller = await makeUser();
    const reporter = await makeUser();
    const { listingId } = await makeListing(seller.id);
    await moderation.submitReport(reporter.id, { listingId, reason: "scam", details: null });
    expect(await profile.deleteAccount(seller.id)).toMatchObject({ ok: true }); // closing keeps everything, so a report can't be dodged
    const [row] = await db.asSystem((tx) => tx`select 1 as x from restix.profiles where id = ${seller.id}`);
    expect(row).toBeTruthy();
  });
});

describe("restrict and reinstate, one listing at a time (11 Dec)", () => {
  const listingStatus = async (id: string) =>
    (await db.asSystem((tx) => tx<{ status: string }[]>`select status from restix.ticket_listings where id = ${id}`))[0].status;
  const eventOf = async (id: string) =>
    (await db.asSystem((tx) => tx<{ eventId: string }[]>`select event_id from restix.ticket_listings where id = ${id}`))[0].eventId;

  it("restricts a seller who has a listing on a cancelled event", async () => {
    const mod = await makeUser({ role: "moderator" });
    const seller = await makeUser();
    const { listingId: open } = await makeListing(seller.id);
    const { listingId: dead } = await makeListing(seller.id);
    const deadEvent = await eventOf(dead);
    await db.asSystem((tx) => tx`update restix.events set status = 'cancelled' where id = ${deadEvent}`);
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "restrict", reason: "Repeated no-shows at handovers" })).toEqual({ ok: true });
    expect(await listingStatus(open)).toBe("paused");
    expect(await listingStatus(dead)).toBe("unavailable"); // can't be paused, so closed for good
    // Un-cancelling the event doesn't bring it back while the seller is restricted.
    await db.asSystem((tx) => tx`update restix.events set status = 'scheduled' where id = ${deadEvent}`);
    expect(await listingStatus(dead)).toBe("unavailable");
  });

  it("takes a long moderator reason (up to 1000 characters)", async () => {
    const mod = await makeUser({ role: "moderator" });
    const seller = await makeUser();
    const { listingId } = await makeListing(seller.id);
    const reason = "Repeated no-shows and misleading listings. ".repeat(15); // about 650 characters
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "restrict", reason })).toEqual({ ok: true });
    expect(await moderation.moderateListing(mod.id, { listingId, action: "hide", reason })).toEqual({ ok: true });
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "suspend", reason: "x" })).toMatchObject({ ok: false, error: expect.stringContaining("reason") });
  });

  it("brings back every listing that can come back when one can't", async () => {
    const mod = await makeUser({ role: "moderator" });
    const seller = await makeUser();
    const ids = [];
    for (let i = 0; i < 3; i++) ids.push((await makeListing(seller.id)).listingId);
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "restrict", reason: "Repeated no-shows at handovers" })).toEqual({ ok: true });
    const blocked = await eventOf(ids[1]);
    await db.asSystem((tx) => tx`update restix.events set transfer_policy = 'prohibited' where id = ${blocked}`);
    expect(await moderation.moderateUser(mod.id, { userId: seller.id, action: "reinstate", reason: "Appeal accepted" })).toEqual({ ok: true });
    expect(await listingStatus(ids[0])).toBe("active");
    expect(await listingStatus(ids[1])).toBe("paused");
    expect(await listingStatus(ids[2])).toBe("active");
  });
});
