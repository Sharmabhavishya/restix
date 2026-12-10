import { describe, expect, it } from "vitest";
import { activeFilterCount, parseFilters, withParams } from "./search-params";

describe("parseFilters", () => {
  it("accepts a valid set", () => {
    const f = parseFilters({ q: " indie ", format: "wristband", min: "100", max: "900", sort: "price_asc", page: "2", event: "spring-fest" });
    expect(f).toMatchObject({ q: "indie", format: "wristband", minPaise: 10_000, maxPaise: 90_000, sort: "price_asc", page: 2, event: "spring-fest" });
    expect(activeFilterCount(f)).toBe(5);
  });

  it("drops anything invalid instead of passing it on", () => {
    const f = parseFilters({ format: "hologram", sort: "drop table", page: "-3", min: "abc", event: "../etc", category: "rave", from: "yesterday", deals: "true", saved: "yes", n: "many" });
    expect(f).toEqual({ q: undefined, event: undefined, category: undefined, format: undefined, minPaise: undefined, maxPaise: undefined, from: undefined, to: undefined, offers: undefined, deals: undefined, saved: undefined, minQty: undefined, sort: "newest", page: 1 });
    expect(parseFilters({ offers: "yes" }).offers).toBeUndefined();
  });

  it("knows every ticket format, and reads old 'digital' links as QR e-tickets", () => {
    for (const f of ["wristband", "paper", "qr", "email", "app", "pass", "token", "other"]) expect(parseFilters({ format: f }).format).toBe(f);
    expect(parseFilters({ format: "digital" }).format).toBe("qr");
    expect(parseFilters({ format: ["paper", "qr"] }).format).toBe("paper");
    expect(parseFilters({ format: "WRISTBAND" }).format).toBeUndefined();
  });

  it("filters to good deals and saved listings", () => {
    const f = parseFilters({ deals: "1", saved: "1" });
    expect(f).toMatchObject({ deals: true, saved: true });
    expect(activeFilterCount(f)).toBe(2);
  });

  it("filters to listings open to offers", () => {
    const f = parseFilters({ offers: "1" });
    expect(f.offers).toBe(true);
    expect(activeFilterCount(f)).toBe(1);
  });

  it("filters to listings with enough tickets for a group", () => {
    const f = parseFilters({ n: "3" });
    expect(f.minQty).toBe(3);
    expect(activeFilterCount(f)).toBe(1);
    expect(parseFilters({ n: "10" }).minQty).toBe(10);
    expect(parseFilters({ n: ["4", "2"] }).minQty).toBe(4);
    for (const bad of ["1", "0", "11", "-2", "2.5", "3e0", "0x3", " ", "abc", "100"]) expect(parseFilters({ n: bad }).minQty).toBeUndefined();
  });

  it("swaps a reversed price range and caps long queries", () => {
    expect(parseFilters({ min: "500", max: "100" })).toMatchObject({ minPaise: 10000, maxPaise: 50000 });
    expect(parseFilters({ q: "x".repeat(200) }).q).toHaveLength(80);
  });

  it("makes the 'to' date inclusive of the whole day (IST)", () => {
    const f = parseFilters({ from: "2026-11-06", to: "2026-11-06" });
    expect(f.from?.toISOString()).toBe("2026-11-05T18:30:00.000Z");
    expect(f.to?.toISOString()).toBe("2026-11-06T18:30:00.000Z");
  });
});

describe("withParams", () => {
  it("replaces and removes keys", () => {
    expect(withParams({ q: "a", page: "3" }, { page: undefined, format: "digital" })).toBe("?q=a&format=digital");
    expect(withParams({}, {})).toBe("");
  });

  it("toggles the group-size filter and keeps it across other changes", () => {
    expect(withParams({ q: "a" }, { n: "2" })).toBe("?q=a&n=2");
    expect(withParams({ q: "a", n: "2" }, { n: undefined })).toBe("?q=a");
    expect(withParams({ n: "3", page: "2" }, { page: undefined, sort: "price_asc" })).toBe("?n=3&sort=price_asc");
  });
});
