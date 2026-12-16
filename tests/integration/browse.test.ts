// /tickets loads in one transaction (browseListings), one stack per event, and derives the total from
// the per-format counts. It must agree with the plain search, for every filter shape.
import { describe, expect, it } from "vitest";
import { db, makeEvent, makeListing, makeUser } from "./helpers";

const listings = await import("@/server/listings");

describe("browseListings", () => {
  it("returns the same page, total and counts as the separate queries", async () => {
    const viewer = await makeUser();
    const seller = await makeUser();
    const { eventId, ticketTypeId } = await makeEvent();
    for (let i = 0; i < 23; i++) {
      const { listingId } = await makeListing(seller.id, { eventId, ticketTypeId });
      // A mix of formats and prices, so format filters and deals both have something to do.
      await db.asSystem((tx) => tx`update restix.ticket_listings
        set format = ${i % 3 === 0 ? "qr" : "wristband"}, asking_price_paise = ${30000 + i * 1000}, version = version + 1
        where id = ${listingId}`);
    }
    for (const f of [{}, { format: "qr" as const }, { deals: true }, { page: 2 }, { sort: "price_asc" as const, format: "wristband" as const }]) {
      const combined = await listings.browseListings(viewer.id, f);
      const separate = await listings.searchListings(viewer.id, f);
      expect(combined.total, JSON.stringify(f)).toBe(separate.total);
      expect(combined.counts).toEqual(await listings.formatCounts(viewer.id, f));
      const mine = combined.stacks.filter((s) => s.eventId === eventId);
      expect(mine, "one tile per event").toHaveLength(combined.page === 1 ? 1 : 0);
    }
  });

  it("stacks an event's listings, cheapest first, with honest totals", async () => {
    const viewer = await makeUser();
    const seller = await makeUser();
    const { eventId, ticketTypeId } = await makeEvent();
    for (const ask of [50000, 20000, 90000, 30000, 70000, 60000, 40000, 80000, 25000, 95000, 21000]) {
      const { listingId } = await makeListing(seller.id, { eventId, ticketTypeId });
      await db.asSystem((tx) => tx`update restix.ticket_listings set asking_price_paise = ${ask}, quantity = 2, version = version + 1 where id = ${listingId}`);
    }
    const [{ slug }] = await db.asSystem((tx) => tx<{ slug: string }[]>`select slug from restix.events where id = ${eventId}`);
    const { stacks, events, total } = await listings.browseListings(viewer.id, { event: slug });
    expect({ events, total }).toEqual({ events: 1, total: 11 });
    expect(stacks[0]).toMatchObject({ eventId, total: 11, tickets: 22, fromPaise: 20000 });
    expect(stacks[0].items).toHaveLength(listings.PER_STACK);
    expect(stacks[0].items.map((l) => l.askingPricePaise).slice(0, 3)).toEqual([20000, 21000, 25000]);
    const under = await listings.browseListings(viewer.id, { event: slug, maxPaise: 25000 });
    expect(under.stacks[0]).toMatchObject({ total: 3, fromPaise: 20000 });
  });
});
