import { describe, expect, it } from "vitest";
import { buyerOpener, sellerOpener, waLink, type DealContext } from "./whatsapp";

const ctx: DealContext = {
  buyerName: "Rohan Mehta",
  sellerName: "Asha K",
  eventName: "Spring Fest: Night 2",
  ticketTypeName: "Night pass",
  quantity: 1,
  unitPricePaise: 80000,
  format: "wristband",
  site: "restix.app",
};

describe("WhatsApp handoff", () => {
  it("writes the seller's opener to the accepted buyer, signed by ResTix", () => {
    expect(sellerOpener(ctx)).toBe(
      "hey Rohan! Asha here, from ResTix 👋 the Spring Fest: Night 2 Night pass is yours, ₹800 like we said. when and where works for you? you can check it before you pay 👍\n\n(via ResTix · restix.app)",
    );
  });

  it("writes the buyer's opener to the seller who accepted", () => {
    expect(buyerOpener(ctx)).toBe(
      "hey Asha! Rohan here, from ResTix. thanks for saying yes to the Spring Fest: Night 2 Night pass. ₹800 works for me. when and where can we meet? I'll pay once I've seen it 🙌\n\n(via ResTix · restix.app)",
    );
  });

  it("spells out each and total for several tickets", () => {
    expect(sellerOpener({ ...ctx, quantity: 3, unitPricePaise: 70000 })).toContain("the 3 Spring Fest: Night 2 tickets are yours");
    expect(sellerOpener({ ...ctx, quantity: 3, unitPricePaise: 70000 })).toContain("₹700 each (₹2,100 total)");
  });

  it("doesn't name a price while an offer is still open", () => {
    expect(sellerOpener({ ...ctx, unitPricePaise: null })).toContain("let's sort out the price here.");
    expect(buyerOpener({ ...ctx, unitPricePaise: null })).not.toContain("₹");
  });

  it("asks to send it over for tickets that travel online, with payment after", () => {
    for (const format of ["qr", "email", "app"] as const) {
      expect(sellerOpener({ ...ctx, format })).toContain("pay once you've checked it");
      expect(buyerOpener({ ...ctx, format })).toContain("I'll pay as soon as it's in");
    }
  });

  it("copes with odd names", () => {
    expect(sellerOpener({ ...ctx, buyerName: "   " })).toMatch(/^hey there!/);
    expect(buyerOpener({ ...ctx, sellerName: "प्रिया शर्मा" })).toMatch(/^hey प्रिया!/);
  });

  it("only links to a real international number", () => {
    expect(waLink("+919876543210", "Hi & bye?")).toBe("https://wa.me/919876543210?text=Hi%20%26%20bye%3F");
    expect(waLink("9876543210", "x")).toBeNull();
    expect(waLink("+91 98765", "x")).toBeNull();
    expect(waLink(null, "x")).toBeNull();
  });
});
